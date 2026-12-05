(() => {
'use strict';
const { TILE, W, H, STAGES, NPCS, STATION } = World;
const SPEED = 110;                       // px/giây
const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
let scale = 2, vw = 0, vh = 0;
function resize() {
  canvas.width = innerWidth; canvas.height = innerHeight;
  scale = innerWidth < 820 ? 1 : 2;      // số nguyên để pixel luôn sắc nét
  vw = canvas.width / scale; vh = canvas.height / scale;
}
addEventListener('resize', resize); resize();
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

/* =====================================================================
 *  VẬT LÝ: bước sóng -> màu, khoảng vân, cường độ vân
 * ===================================================================== */
function wl2rgb(w) {
  let r = 0, g = 0, b = 0;
  if (w >= 380 && w < 440) { r = -(w - 440) / 60; b = 1; }
  else if (w < 490) { g = (w - 440) / 50; b = 1; }
  else if (w < 510) { g = 1; b = -(w - 510) / 20; }
  else if (w < 580) { r = (w - 510) / 70; g = 1; }
  else if (w < 645) { r = 1; g = -(w - 645) / 65; }
  else { r = 1; }
  let f = 1;
  if (w < 420) f = 0.3 + 0.7 * (w - 380) / 40; else if (w > 700) f = 0.3 + 0.7 * (780 - w) / 80;
  return [r, g, b].map(v => Math.round(255 * Math.pow(Math.max(0, v) * f, 0.8)));
}
const WL = []; for (let w = 400; w <= 700; w += 15) WL.push(w);
const WL_RGB = WL.map(wl2rgb);
const WHITE0 = WL_RGB.reduce((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]);
const iMM = (lambdaNm, aMM, DM) => lambdaNm * DM / aMM / 1000;      // i = λD/a (mm)
function fringeRGB(xmm, e) {
  if (!e.white) {
    const I = Math.pow(Math.cos(Math.PI * xmm / iMM(e.lambda, e.a, e.D)), 2), c = wl2rgb(e.lambda);
    return [c[0] * I, c[1] * I, c[2] * I];
  }
  let r = 0, g = 0, b = 0;
  for (let k = 0; k < WL.length; k++) {
    const I = Math.pow(Math.cos(Math.PI * xmm / iMM(WL[k], e.a, e.D)), 2);
    r += WL_RGB[k][0] * I; g += WL_RGB[k][1] * I; b += WL_RGB[k][2] * I;
  }
  return [r / WHITE0[0] * 255, g / WHITE0[1] * 255, b / WHITE0[2] * 255];
}
function paintFringes(g, n, pxPerMm, vertical, thick, e) {
  for (let i = 0; i < n; i++) {
    const c = fringeRGB((i - n / 2) / pxPerMm, e);
    g.fillStyle = `rgb(${Math.min(255, c[0]) | 0},${Math.min(255, c[1]) | 0},${Math.min(255, c[2]) | 0})`;
    if (vertical) g.fillRect(0, i, thick, 1); else g.fillRect(i, 0, 1, thick);
  }
}
const exp = { lambda: 600, a: 1.0, D: 2.0, white: false };       // thông số thí nghiệm (mỗi người tự chỉnh)
const SCREEN = { tx: 39, ty: 5, rows: 7 };                         // màn quan sát trong Nhà thí nghiệm
const screenTex = document.createElement('canvas'); screenTex.width = 28; screenTex.height = SCREEN.rows * TILE;
function renderScreenTex() {
  const g = screenTex.getContext('2d'); g.clearRect(0, 0, 28, screenTex.height);
  paintFringes(g, screenTex.height, 16, true, 28, exp);
}
renderScreenTex();

/* =====================================================================
 *  TRÌNH TẠO NHÂN VẬT
 * ===================================================================== */
function sanitizeLook(r) {
  const L = Object.assign({}, World.DEFAULT_LOOK); r = r || {};
  for (const k of Object.keys(World.LIMITS)) { const v = Number(r[k]); if (Number.isInteger(v) && v >= 0 && v < World.LIMITS[k]) L[k] = v; }
  L.print = String(r.print === undefined ? L.print : r.print).replace(/\D/g, '').slice(0, 2);
  return L;
}
function loadLook() { try { const j = JSON.parse(localStorage.getItem('yg-look')); if (j) return sanitizeLook(j); } catch (_) {} return sanitizeLook(null); }
let myLook = loadLook();

function makeCreator(look) {
  const root = document.createElement('div'); root.className = 'creator';
  const prevCol = document.createElement('div'); prevCol.className = 'cr-prev';
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 24;
  const cx = cv.getContext('2d'), dirs = ['down', 'right', 'up', 'left'];
  let di = 0;
  const draw = () => { cx.clearRect(0, 0, 16, 24); cx.drawImage(Art.getSprite(look, dirs[di], 0), 0, 0); };
  const tm = setInterval(() => { if (!root.isConnected) return clearInterval(tm); di = (di + 1) % 4; draw(); }, 1100);
  const mkBtn = (txt, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small ' + (cls || ''); b.textContent = txt; b.onclick = fn; return b; };
  const optsEl = document.createElement('div'); optsEl.className = 'cr-opts';
  const refreshers = [];
  const refresh = () => { refreshers.forEach(f => f()); draw(); };
  Art.OPTS.forEach(o => {
    const row = document.createElement('div'); row.className = 'opt';
    const lab = document.createElement('span'); lab.textContent = o.label;
    const ctl = document.createElement('div'); ctl.className = 'ctl';
    if (o.text) {
      const inp = document.createElement('input'); inp.maxLength = 2; inp.inputMode = 'numeric'; inp.placeholder = 'vd: 78'; inp.value = look.print;
      inp.oninput = () => { look.print = inp.value.replace(/\D/g, '').slice(0, 2); inp.value = look.print; draw(); };
      refreshers.push(() => { inp.value = look.print; });
      ctl.append(inp);
    } else {
      const n = World.LIMITS[o.key], val = document.createElement('div'); val.className = 'val';
      const step = d => { look[o.key] = (look[o.key] + d + n) % n; refresh(); };
      refreshers.push(() => {
        val.textContent = '';
        if (o.colors) { const sw = document.createElement('i'); sw.className = 'sw'; sw.style.background = o.colors[look[o.key]]; val.append(sw, ` ${look[o.key] + 1}/${n}`); }
        else val.textContent = o.names[look[o.key]];
      });
      ctl.append(mkBtn('◀', () => step(-1)), val, mkBtn('▶', () => step(1)));
    }
    row.append(lab, ctl); optsEl.append(row);
  });
  const acts = document.createElement('div'); acts.className = 'row';
  acts.append(
    mkBtn('Ngẫu nhiên', () => { for (const k of Object.keys(World.LIMITS)) look[k] = Math.floor(Math.random() * World.LIMITS[k]); look.print = String(Math.floor(Math.random() * 100)); refresh(); }, 'ghost'),
    mkBtn('Mặc định', () => { Object.assign(look, World.DEFAULT_LOOK); refresh(); }, 'ghost'));
  prevCol.append(cv, acts); root.append(prevCol, optsEl);
  refresh();
  return root;
}
$('cr-slot').append(makeCreator(myLook));

/* =====================================================================
 *  TRẠNG THÁI & MẠNG
 * ===================================================================== */
const socket = io();
const players = new Map();       // id -> {id,name,look,x,y,tx,ty,dir,moving,score,stage,seen}
let me = null, quest = null, modal = null;
const keys = new Set(), bubbles = new Map();
let lastSent = '', lastSendAt = 0;
const cam = { x: World.SPAWN.x - 320, y: World.SPAWN.y - 180 };

function upsert(p) {
  let o = players.get(p.id);
  if (!o) { o = { id: p.id, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: 'down', moving: false }; players.set(p.id, o); }
  Object.assign(o, { name: p.name, look: sanitizeLook(p.look), score: p.score, stage: p.stage });
  if (p.x !== undefined && !(me && o.id === me.id) && !o.seen) { o.x = o.tx = p.x; o.y = o.ty = p.y; o.dir = p.dir || 'down'; o.seen = true; }
  return o;
}
$('join-form').addEventListener('submit', e => {
  e.preventDefault();
  $('join-err').textContent = '';
  socket.emit('join', { name: $('name').value, look: myLook });
});
try { $('name').value = localStorage.getItem('yg-name') || ''; } catch (_) {}
socket.on('join:error', msg => { $('join-err').textContent = msg; });
socket.on('joined', d => {
  try { localStorage.setItem('yg-name', d.me.name); localStorage.setItem('yg-look', JSON.stringify(myLook)); } catch (_) {}
  me = upsert(d.me); me.seen = true;
  quest = d.quest;
  applyRoster(d.roster);
  $('join').classList.add('hidden');
  ['hud-quest', 'hud-right', 'help', 'chat'].forEach(id => $(id).classList.remove('hidden'));
  $('me-name').textContent = me.name;
  cam.x = me.x - vw / 2; cam.y = me.y - vh / 2;
  updateQuestHud(); drawFace($('me-face'), me.look, true);
});
function applyRoster(r) {
  const ids = new Set(r.players.map(p => p.id));
  for (const id of [...players.keys()]) if (!ids.has(id)) players.delete(id);
  r.players.forEach(upsert);
  $('online').textContent = r.online;
  const ol = $('board'); ol.textContent = '';
  r.board.forEach(b => {
    const li = document.createElement('li'); if (me && b.id === me.id) li.className = 'me';
    const a = document.createElement('span'); a.textContent = b.name;
    const s = document.createElement('span'); s.textContent = b.score + 'đ';
    li.append(a, s); ol.appendChild(li);
  });
}
socket.on('roster', applyRoster);
socket.on('state', list => {
  for (const [id, x, y, dir, mv] of list) {
    const o = players.get(id); if (!o || (me && id === me.id)) continue;
    o.tx = x; o.ty = y; o.dir = dir; o.moving = !!mv;
  }
});
socket.on('snap', s => { if (me) { me.x = s.x; me.y = s.y; } });
socket.on('toast', t => toast(t.text, t.type));
socket.on('quest:state', q => { quest = q; updateQuestHud(); if (modal === 'lab') refreshLab(); });
socket.on('quest:question', showQuestion);
socket.on('quest:result', onResult);
socket.on('chat', m => {
  bubbles.set(m.id, { text: m.text, until: performance.now() + 5500 });
  const d = document.createElement('div'), b = document.createElement('b');
  b.textContent = m.name + ': '; d.append(b, document.createTextNode(m.text));
  const log = $('chatlog'); log.append(d); while (log.children.length > 6) log.firstChild.remove();
  setTimeout(() => d.remove(), 9000);
});
socket.on('disconnect', () => toast('Mất kết nối server. Đang thử kết nối lại...', 'err'));
let toastTimer;
function toast(text, type) {
  const t = $('toast'); t.textContent = text; t.className = type || 'ok'; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3400);
}
function drawFace(cv, look, headOnly) {
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
  const s = Art.getSprite(look, 'down', 0);
  if (headOnly) c.drawImage(s, 0, 0, 16, 16, 0, 0, cv.width, cv.height);
  else { const h = cv.height, w = h * 16 / 24; c.drawImage(s, (cv.width - w) / 2, 0, w, h); }
}

/* =====================================================================
 *  NHIỆM VỤ & TƯƠNG TÁC
 * ===================================================================== */
const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
const targetText = t => `λ = ${t.lambda} nm, a = ${fmt(t.a)} mm, D = ${fmt(t.D)} m`;
const NPC_PLACE = { farmer: 'Nhà Bác Nông', smith: 'Lò rèn', keeper: 'Kho làng', baker: 'Quán Bà Lan', chief: 'Nhà Trưởng làng' };
const stageNpc = () => (quest && !quest.finished) ? World.npcById(STAGES[quest.stage].npc) : null;

function updateQuestHud() {
  if (!quest) return;
  const ul = $('q-steps'); ul.textContent = '';
  const add = (text, cls) => { const li = document.createElement('li'); li.textContent = text; li.className = cls; ul.appendChild(li); };
  if (quest.finished) { $('q-head').textContent = 'Hoàn thành mọi nhiệm vụ!'; add('Cả làng đã hiểu giao thoa ánh sáng nhờ bạn.', 'done'); }
  else {
    const s = STAGES[quest.stage], n = stageNpc();
    $('q-head').textContent = `Nhiệm vụ ${quest.stage + 1}/${STAGES.length}: ${s.title}`;
    add(`Gặp ${n.name} (${NPC_PLACE[n.id]}) để nhận việc`, quest.accepted ? 'done' : 'now');
    add(`Tại bàn thí nghiệm Y-âng, đặt ${targetText(s.target)} rồi ghi nhận`, quest.observed ? 'done' : (quest.accepted ? 'now' : ''));
    add(`Quay lại gặp ${n.name} và trả lời câu hỏi`, quest.observed ? 'now' : '');
  }
  $('q-score').textContent = 'Điểm: ' + quest.score;
}
function objective() {
  if (!quest || quest.finished) return null;
  if (!quest.accepted || quest.observed) return stageNpc();
  return STATION;
}
function interactionTarget() {
  if (!me || !quest) return null;
  let best = null, bd = 64;
  for (const n of NPCS) { const d = Math.hypot(me.x - n.x, me.y - n.y); if (d < bd) { bd = d; best = n; } }
  if (best) return { type: 'npc', npc: best, text: `Nhấn E: nói chuyện với ${best.name}` };
  if (Math.hypot(me.x - STATION.x, me.y - STATION.y) < STATION.r) return { type: 'station', text: 'Nhấn E: vận hành thí nghiệm Y-âng' };
  return null;
}
function interact() {
  const t = interactionTarget(); if (!t || modal) return;
  if (t.type === 'npc') talkTo(t.npc); else openLab();
}

/* ---- Cửa sổ ---- */
function openModal(name) { modal = name; keys.clear(); $(name).classList.remove('hidden'); }
function closeModal() {
  if (modal === 'quiz') socket.emit('quest:cancel');
  if (modal === 'talk' && T.timer) { clearInterval(T.timer); T.timer = null; }
  if (modal) $(modal).classList.add('hidden');
  if (modal === 'wardrobe') $('wd-slot').textContent = '';
  modal = null;
}

/* ---- Hộp thoại NPC (gõ chữ từng ký tự) ---- */
const T = { n: null, lines: [], i: 0, pos: 0, timer: null, actions: [] };
function talkTo(n) {
  const idx = STAGES.findIndex(s => s.npc === n.id), cur = quest.stage;
  const mine = !quest.finished && idx === cur;
  let lines, actions = [];
  if (mine && !quest.accepted) {
    lines = [...n.intro, `Nhiệm vụ: ở bàn thí nghiệm Y-âng trong Nhà thí nghiệm, hãy đặt ${targetText(STAGES[idx].target)}, bấm "Ghi nhận kết quả", rồi quay lại gặp ${n.name}.`];
    actions = [{ label: 'Nhận nhiệm vụ', fn: () => socket.emit('quest:accept') }];
  } else if (mine && !quest.observed) {
    lines = [`Cháu nhớ nhé: đặt ${targetText(STAGES[idx].target)} ở bàn thí nghiệm Y-âng rồi quay lại đây.`];
  } else if (mine) {
    lines = n.ready; actions = [{ label: 'Trả lời câu hỏi', fn: () => socket.emit('quest:ask') }];
  } else if (idx > cur && !quest.finished) {
    lines = [`Chào cháu! Cháu cứ giúp ${stageNpc().name} trước đã, rồi quay lại gặp ${n.name} sau nhé.`];
  } else if (n.id === 'young' && quest.finished) {
    lines = ['Em đã hoàn thành mọi nhiệm vụ! Cả làng biết ơn em đấy.'];
  } else lines = n.idle;
  T.n = n; T.lines = lines; T.i = 0; T.actions = actions;
  $('talk-name').textContent = n.name; $('talk-role').textContent = n.role;
  drawFace($('talk-face'), n.look, false);
  openModal('talk'); typeLine();
}
function typeLine() {
  clearInterval(T.timer); T.pos = 0;
  const txt = T.lines[T.i];
  $('talk-text').textContent = ''; $('talk-actions').textContent = '';
  T.timer = setInterval(() => {
    T.pos += 2; $('talk-text').textContent = txt.slice(0, T.pos);
    if (T.pos >= txt.length) { clearInterval(T.timer); T.timer = null; lineDone(); }
  }, 22);
}
function talkBtn(label, fn, ghost) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small' + (ghost ? ' ghost' : ''); b.textContent = label; b.onclick = fn; return b; }
function lineDone() {
  const box = $('talk-actions'); box.textContent = '';
  if (T.i < T.lines.length - 1) box.append(talkBtn('Tiếp ▶ (E)', advance));
  else {
    T.actions.forEach(a => box.append(talkBtn(a.label, () => { closeModal(); a.fn(); })));
    box.append(talkBtn(T.actions.length ? 'Để sau' : 'Đóng (E)', closeModal, true));
  }
}
function advance() {
  if (T.timer) { clearInterval(T.timer); T.timer = null; $('talk-text').textContent = T.lines[T.i]; lineDone(); return; }
  if (T.i < T.lines.length - 1) { T.i++; typeLine(); } else if (!T.actions.length) closeModal();
}
$('talk').addEventListener('click', e => { if (e.target.closest('button')) return; advance(); });

/* ---- Tủ đồ ---- */
function openWardrobe() {
  const copy = Object.assign({}, myLook);
  $('wd-slot').append(makeCreator(copy));
  $('wd-save').onclick = () => {
    myLook = sanitizeLook(copy); me.look = myLook;
    try { localStorage.setItem('yg-look', JSON.stringify(myLook)); } catch (_) {}
    socket.emit('look', myLook); drawFace($('me-face'), myLook, true); closeModal(); toast('Đã đổi trang phục!', 'ok');
  };
  openModal('wardrobe');
}
$('wd-close').onclick = closeModal;

/* ---- Thí nghiệm Y-âng ---- */
const fringeCv = $('fringe'), fringeCtx = fringeCv.getContext('2d');
function openLab() { refreshLab(); openModal('lab'); }
function refreshLab() {
  const t = $('lab-target');
  if (quest.finished) { t.textContent = 'Bạn đã hoàn thành mọi nhiệm vụ. Cứ thoải mái thử nghiệm!'; t.className = 'target ok'; }
  else if (!quest.accepted) { t.textContent = 'Hãy gặp ' + stageNpc().name + ' (' + NPC_PLACE[stageNpc().id] + ') để nhận nhiệm vụ rồi quay lại đây.'; t.className = 'target'; }
  else { t.textContent = 'Yêu cầu: ' + targetText(STAGES[quest.stage].target) + (quest.observed ? '  ✔ đã ghi nhận' : ''); t.className = 'target' + (quest.observed ? ' ok' : ''); }
  $('lab-observe').disabled = quest.finished || !quest.accepted || quest.observed;
  $('s-lambda').value = exp.lambda; $('s-a').value = exp.a; $('s-D').value = exp.D; $('s-white').checked = exp.white;
  updateLab();
}
function updateLab() {
  exp.lambda = +$('s-lambda').value; exp.a = +$('s-a').value; exp.D = +$('s-D').value; exp.white = $('s-white').checked;
  $('s-lambda').disabled = exp.white;
  $('v-lambda').textContent = exp.white ? 'ánh sáng trắng' : exp.lambda + ' nm';
  $('v-a').textContent = fmt(exp.a) + ' mm'; $('v-D').textContent = fmt(exp.D) + ' m';
  const i = iMM(exp.lambda, exp.a, exp.D);
  $('lab-data').innerHTML = exp.white
    ? 'Ánh sáng trắng: i<sub>tím</sub> ≈ ' + fmt(iMM(400, exp.a, exp.D), 2) + ' mm, i<sub>đỏ</sub> ≈ ' + fmt(iMM(700, exp.a, exp.D), 2) + ' mm.<br>Vân trung tâm màu trắng, hai bên là quang phổ: tím gần, đỏ xa.'
    : `i = λD/a = <b>${fmt(i, 2)} mm</b><br>Vân sáng: x = k·i<br>&nbsp; k=1: ${fmt(i, 2)} · k=2: ${fmt(2 * i, 2)} · k=3: ${fmt(3 * i, 2)} mm<br>Vân tối: x = (k+½)·i<br>&nbsp; k=0: ${fmt(.5 * i, 2)} · k=1: ${fmt(1.5 * i, 2)} · k=2: ${fmt(2.5 * i, 2)} mm`;
  const g = fringeCtx, w = fringeCv.width, ppm = 30;
  paintFringes(g, w, ppm, false, fringeCv.height, exp);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, fringeCv.height - 16, w, 16);
  g.fillStyle = '#fff'; g.font = '12px monospace'; g.textAlign = 'center';
  const iw = exp.white ? iMM(550, exp.a, exp.D) : i;
  for (let k = -5; k <= 5; k++) { const x = w / 2 + k * iw * ppm; if (x > 4 && x < w - 4) g.fillText(k === 0 ? '0' : 'k=' + k, x, fringeCv.height - 4); }
  renderScreenTex();
}
['s-lambda', 's-a', 's-D', 's-white'].forEach(id => $(id).addEventListener('input', updateLab));
$('lab-close').onclick = closeModal;
$('lab-observe').onclick = () => socket.emit('quest:observe', { lambda: exp.lambda, a: exp.a, D: exp.D });

/* ---- Câu hỏi ---- */
let quizLocked = false;
function showQuestion(q) {
  quizLocked = false;
  $('quiz-title').textContent = `Câu hỏi ${q.stage + 1}/${STAGES.length}: ${q.title}`;
  $('quiz-q').textContent = q.q;
  const box = $('quiz-opts'); box.textContent = '';
  q.options.forEach((t, i) => {
    const b = document.createElement('button'); b.textContent = String.fromCharCode(65 + i) + '. ' + t; b.dataset.i = i;
    b.onclick = () => { if (!quizLocked) socket.emit('quest:answer', i); };
    box.appendChild(b);
  });
  $('quiz-msg').textContent = ''; $('quiz-msg').className = '';
  $('quiz-next').classList.add('hidden');
  openModal('quiz');
}
function onResult(r) {
  const msg = $('quiz-msg');
  quest = { stage: r.stage, accepted: r.accepted, observed: r.observed, finished: r.finished, score: r.score };
  if (r.correct) {
    quizLocked = true;
    document.querySelectorAll('#quiz-opts button').forEach(b => b.disabled = true);
    msg.className = 'ok'; msg.textContent = `Chính xác! +${r.points} điểm. ${r.explanation}`;
    const nx = $('quiz-next'); nx.classList.remove('hidden');
    nx.textContent = r.finished ? 'Hoàn thành!' : 'Chặng tiếp theo';
    nx.onclick = () => { closeModal(); toast(r.finished ? 'Bạn đã hoàn thành mọi nhiệm vụ!' : 'Nhiệm vụ mới: hãy gặp ' + stageNpc().name + '!', 'ok'); };
  } else {
    const b = document.querySelector(`#quiz-opts button[data-i="${r.choice}"]`);
    if (b) { b.classList.add('wrong'); b.disabled = true; }
    msg.className = 'err'; msg.textContent = 'Chưa đúng. Gợi ý: ' + r.hint;
  }
  updateQuestHud();
}
$('quiz-next').onclick = closeModal;

/* =====================================================================
 *  ĐIỀU KHIỂN
 * ===================================================================== */
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const chatIn = $('chat-in');
chatIn.addEventListener('keydown', e => {
  if (e.code === 'Enter') { const t = chatIn.value.trim(); if (t) socket.emit('chat', t); chatIn.value = ''; chatIn.blur(); }
  else if (e.code === 'Escape') { chatIn.value = ''; chatIn.blur(); }
  e.stopPropagation();
});
addEventListener('keydown', e => {
  if (!me) return;
  if (e.code === 'Escape') { closeModal(); return; }
  if (e.target && e.target.tagName === 'INPUT') return;
  if (modal === 'talk') { if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.repeat) { advance(); e.preventDefault(); } return; }
  if (modal) return;
  if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
  else if (e.code === 'KeyE' && !e.repeat) interact();
  else if (e.code === 'KeyC' && !e.repeat) openWardrobe();
  else if (e.code === 'Enter') { keys.clear(); chatIn.focus(); e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
addEventListener('blur', () => keys.clear());

/* Đom đóm / bụi sáng (toạ độ màn hình) */
const FF = Array.from({ length: 30 }, () => ({ x: Math.random() * 640, y: Math.random() * 360, vx: (Math.random() - .5) * 10, vy: (Math.random() - .5) * 8, ph: Math.random() * 6.28 }));

function update(dt) {
  for (const o of players.values()) {
    if (o === me) continue;
    const k = Math.min(1, dt * 12);
    o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k;
  }
  for (const f of FF) {
    f.x += (f.vx + Math.sin(f.ph) * 6) * dt; f.y += (f.vy + Math.cos(f.ph * 1.3) * 6) * dt; f.ph += dt;
    if (f.x < -10) f.x = vw + 10; if (f.x > vw + 10) f.x = -10; if (f.y < -10) f.y = vh + 10; if (f.y > vh + 10) f.y = -10;
  }
  let fx = World.SPAWN.x, fy = World.SPAWN.y;
  if (me) {
    let dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    let dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    me.moving = !!(dx || dy);
    if (dx) me.dir = dx > 0 ? 'right' : 'left'; else if (dy) me.dir = dy > 0 ? 'down' : 'up';
    if (me.moving) {
      const len = Math.hypot(dx, dy); dx /= len; dy /= len;
      const nx = me.x + dx * SPEED * dt; if (!World.blocked(nx, me.y)) me.x = nx;
      const ny = me.y + dy * SPEED * dt; if (!World.blocked(me.x, ny)) me.y = ny;
    }
    const now = performance.now();
    const sig = `${me.moving}|${me.dir}|${Math.round(me.x)}|${Math.round(me.y)}`;
    if (sig !== lastSent && now - lastSendAt > 50) {
      socket.emit('move', { x: me.x, y: me.y, dir: me.dir, moving: me.moving });
      lastSent = sig; lastSendAt = now;
    }
    fx = me.x; fy = me.y;
  }
  const k = Math.min(1, dt * 8);
  cam.x += (fx - vw / 2 - cam.x) * k; cam.y += (fy - vh / 2 - cam.y) * k;
  const mw = W * TILE, mh = H * TILE;
  cam.x = mw <= vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, cam.x));
  cam.y = mh <= vh ? (mh - vh) / 2 : Math.max(0, Math.min(mh - vh, cam.y));
  const t = interactionTarget(), pr = $('prompt');
  if (t && !modal) { pr.textContent = t.text; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
}

/* =====================================================================
 *  VẼ
 * ===================================================================== */
const mapCanvas = Art.buildMap(), miniBase = Art.buildMini();
const mini = $('minimap'), mctx = mini.getContext('2d');
const TREES = [], SWAY = [], WATER = [];
for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
  const c = World.tileAt(tx, ty);
  if (c === 't') TREES.push({ x: tx * TILE, y: ty * TILE - 16, sortY: ty * TILE + 30, v: Math.floor(Art.rnd(tx, ty, 11) * 3) });
  else if (c === 'g' && Art.rnd(tx, ty, 50) > 0.55) SWAY.push({ x: tx * TILE + (Art.rnd(tx, ty, 51) * 28 | 0), y: ty * TILE + 8 + (Art.rnd(tx, ty, 52) * 20 | 0), ph: Art.rnd(tx, ty, 53) * 6.28, k: 0 });
  else if (c === 'A' || c === 'P') for (let i = 0; i < 3; i++) SWAY.push({ x: tx * TILE + 4 + (Art.rnd(tx, ty, 60 + i) * 24 | 0), y: ty * TILE + 10 + (Art.rnd(tx, ty, 70 + i) * 18 | 0), ph: Art.rnd(tx, ty, 80 + i) * 6.28, k: c === 'A' ? 1 : 2 });
  else if (c === 'W') WATER.push([tx, ty]);
}

function label(text, x, y, color, size) {
  ctx.font = `bold ${size || 9}px monospace`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(text, x, y);
  ctx.fillStyle = color || '#fff'; ctx.fillText(text, x, y);
}
function drawBubble(text, x, y) {
  ctx.font = '9px monospace'; ctx.textAlign = 'center';
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > 22) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  lines.push(cur);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 10, h = lines.length * 11 + 6, bx = Math.round(x - w / 2), by = Math.round(y - h);
  ctx.fillStyle = '#000'; ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
  ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, w, h); ctx.fillRect(Math.round(x) - 2, by + h, 4, 3);
  ctx.fillStyle = '#1b1f3d'; lines.forEach((l, i) => ctx.fillText(l, x, by + 10 + i * 11));
}
function drawActor(o, t, isNpc) {
  let frame = 0;
  if (!isNpc && o.moving) frame = [1, 0, 2, 0][Math.floor(t * 8) % 4];
  const bob = isNpc ? (Math.sin(t * 2 + o.x) > 0.6 ? -1 : 0) : 0;
  ctx.drawImage(Art.getSprite(o.look, isNpc ? 'down' : o.dir, frame), Math.round(o.x - 16), Math.round(o.y - 40 + bob), 32, 48);
  label(o.name || '...', Math.round(o.x), Math.round(o.y - 43 + bob), isNpc ? '#9fe3ff' : (o === me ? '#ffd84a' : '#fff'));
}
function drawLight(t) {
  const lc = exp.white ? [255, 255, 255] : wl2rgb(exp.lambda);
  const col = a => `rgba(${lc[0]},${lc[1]},${lc[2]},${a})`;
  const cy = 8.5 * TILE, plate = 31 * TILE, scr = SCREEN.tx * TILE;
  rect(ctx, 26 * TILE, cy - 2, 5 * TILE, 4, col(.9)); rect(ctx, 26 * TILE, cy - 5, 5 * TILE, 10, col(.22 + 0.04 * Math.sin(t * 6)));
  rect(ctx, plate + 14, cy - 11, 4, 3, col(1)); rect(ctx, plate + 14, cy + 8, 4, 3, col(1));
  for (const sy of [cy - 10, cy + 10]) {
    ctx.fillStyle = col(.10 + 0.02 * Math.sin(t * 3));
    ctx.beginPath(); ctx.moveTo(plate + 32, sy); ctx.lineTo(scr, SCREEN.ty * TILE); ctx.lineTo(scr, (SCREEN.ty + SCREEN.rows) * TILE); ctx.closePath(); ctx.fill();
  }
  ctx.drawImage(screenTex, scr + 2, SCREEN.ty * TILE);
}
function drawAmbientWorld(t, x0, y0, x1, y1) {
  // nhấp nháy mặt nước
  for (const [tx, ty] of WATER) {
    const wx = tx * TILE, wy = ty * TILE; if (wx < x0 - 32 || wx > x1 || wy < y0 - 32 || wy > y1) continue;
    for (let i = 0; i < 2; i++) {
      const a = Math.sin(t * 2 + Art.rnd(tx, ty, 90 + i) * 6.28);
      if (a > 0.7) rect(ctx, wx + 4 + (Art.rnd(tx, ty, 92 + i) * 22 | 0), wy + 4 + (Art.rnd(tx, ty, 94 + i) * 22 | 0), 2, 2, 'rgba(255,255,255,.75)');
    }
  }
  // cỏ, lúa đung đưa theo gió
  for (const s of SWAY) {
    if (s.x < x0 - 8 || s.x > x1 + 8 || s.y < y0 - 8 || s.y > y1 + 8) continue;
    const off = Math.round(Math.sin(t * 2.2 + s.ph + s.x * 0.01) * 1.2);
    if (s.k === 0) { rect(ctx, s.x, s.y - 1, 1, 2, '#3b7d30'); rect(ctx, s.x + (off >> 1), s.y - 2, 1, 1, '#4f9a3f'); rect(ctx, s.x + off, s.y - 3, 1, 1, '#7ccb62'); }
    else if (s.k === 1) { rect(ctx, s.x, s.y, 1, 5, '#b8923c'); rect(ctx, s.x - 1 + off, s.y - 2, 3, 2, '#f0cc5c'); }
    else { rect(ctx, s.x, s.y, 1, 4, '#2f8a3a'); rect(ctx, s.x + off, s.y - 2, 1, 3, '#6cc766'); }
  }
  // lò rèn: ánh lửa nhấp nháy + khói ống khói
  const fl = 0.28 + 0.08 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23);
  const gr = ctx.createRadialGradient(49 * TILE, 4.5 * TILE, 4, 49 * TILE, 4.5 * TILE, 96);
  gr.addColorStop(0, `rgba(255,150,40,${fl})`); gr.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = gr; ctx.fillRect(49 * TILE - 100, 4.5 * TILE - 100, 200, 200);
  for (let k = 0; k < 6; k++) {
    const p = (t * 0.35 + k / 6) % 1, sx = 48.5 * TILE + Math.sin(p * 6 + k) * 7 + p * 10, sy = 3 * TILE - 4 - p * 70, r = 3 + p * 6;
    ctx.fillStyle = `rgba(200,200,210,${0.4 * (1 - p)})`; ctx.fillRect(Math.round(sx - r / 2), Math.round(sy - r / 2), Math.round(r), Math.round(r));
  }
  // bóng mây trôi chậm
  ctx.fillStyle = 'rgba(8,24,56,.085)';
  const M = H * TILE + 400;
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 517 + t * (7 + i)) % (W * TILE + 700)) - 350;
    const cy = (((i * 331 + t * (3 + i % 3) * (i % 2 ? 1 : -1)) % M) + M) % M - 200;
    ctx.beginPath(); ctx.ellipse(cx, cy, 230 + i * 25, 95 + i * 9, 0, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 120, cy + 30, 150, 70, 0, 0, 6.3); ctx.fill();
  }
}
function drawScreenFx(t) {
  const w = canvas.width, h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // tia nắng xiên trôi nhẹ
  ctx.fillStyle = 'rgba(255,244,190,.045)';
  for (let i = 0; i < 4; i++) {
    const bx = (((i * 0.27 + t * 0.01) % 1.3) - 0.15) * w;
    ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + 90, 0); ctx.lineTo(bx - 230, h); ctx.lineTo(bx - 320, h); ctx.closePath(); ctx.fill();
  }
  // ánh sáng ấm + vignette
  const warm = ctx.createLinearGradient(0, 0, w, h);
  warm.addColorStop(0, `rgba(255,236,170,${0.10 + 0.03 * Math.sin(t * 0.5)})`); warm.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = warm; ctx.fillRect(0, 0, w, h);
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(6,8,26,0)'); vg.addColorStop(1, 'rgba(6,8,26,.38)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  // đom đóm
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  for (const f of FF) {
    const a = 0.45 + 0.55 * Math.sin(f.ph * 2.2);
    ctx.fillStyle = `rgba(255,240,140,${0.18 * a})`; ctx.fillRect(Math.round(f.x) - 2, Math.round(f.y) - 2, 5, 5);
    ctx.fillStyle = `rgba(255,248,190,${0.9 * a})`; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
  }
}
function drawArrow(t) {
  const o = objective(); if (!o || !me) return;
  const dx = o.x - me.x, dy = o.y - me.y, d = Math.hypot(dx, dy);
  if (d < 90) return;
  const a = Math.atan2(dy, dx), r = 36 + Math.sin(t * 6) * 2;
  ctx.save(); ctx.translate(me.x + Math.cos(a) * r, me.y - 16 + Math.sin(a) * r); ctx.rotate(a);
  ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -7); ctx.lineTo(-1, 0); ctx.lineTo(-4, 7); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.restore();
}
function drawMini(t) {
  mctx.imageSmoothingEnabled = false; mctx.drawImage(miniBase, 0, 0);
  mctx.strokeStyle = 'rgba(255,255,255,.75)'; mctx.lineWidth = 1; mctx.strokeRect(Math.round(cam.x / TILE * 3) + .5, Math.round(cam.y / TILE * 3) + .5, Math.round(vw / TILE * 3), Math.round(vh / TILE * 3));
  for (const n of NPCS) { mctx.fillStyle = '#6fd8ff'; mctx.fillRect(Math.round(n.x / TILE * 3) - 1, Math.round(n.y / TILE * 3) - 1, 3, 3); }
  mctx.fillStyle = '#ff9ad0'; mctx.fillRect(Math.round(STATION.x / TILE * 3) - 2, Math.round(STATION.y / TILE * 3) - 2, 5, 5);
  const o = objective();
  if (o && Math.floor(t * 2.5) % 2 === 0) { const ox = Math.round(o.x / TILE * 3), oy = Math.round(o.y / TILE * 3); mctx.fillStyle = '#ff4040'; mctx.fillRect(ox - 3, oy - 3, 7, 7); mctx.fillStyle = '#fff'; mctx.fillRect(ox - 1, oy - 1, 3, 3); }
  for (const p of players.values()) { if (!p.seen && p !== me) continue; mctx.fillStyle = p === me ? '#ffd84a' : '#ffffff'; const s = p === me ? 5 : 3; mctx.fillRect(Math.round(p.x / TILE * 3) - (s >> 1), Math.round(p.y / TILE * 3) - (s >> 1), s, s); }
}
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#12152b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const cx = Math.round(cam.x), cy = Math.round(cam.y);
  ctx.translate(-cx, -cy);
  ctx.drawImage(mapCanvas, 0, 0);
  const x0 = cx, y0 = cy, x1 = cx + vw, y1 = cy + vh;

  drawLight(t);
  for (const [name, tx, ty] of World.PLACES) {
    const px = tx * TILE, py = ty * TILE;
    if (px > x0 - 100 && px < x1 + 100 && py > y0 - 20 && py < y1 + 20) label(name, px, py, /^(NHÀ|LÒ|KHO|QUÁN)/.test(name) ? '#fff0b8' : '#d9ffd0', 9);
  }

  // thực thể sắp theo y: cây, NPC, người chơi
  const ents = [];
  for (const tr of TREES) if (tr.x > x0 - 40 && tr.x < x1 + 8 && tr.y > y0 - 56 && tr.y < y1 + 8) ents.push({ y: tr.sortY, f: () => ctx.drawImage(Art.TREE_SPRITES[tr.v], tr.x, tr.y) });
  const sn = stageNpc();
  for (const n of NPCS) ents.push({ y: n.y + 8, f: () => {
    drawActor(n, t, true);
    if (sn && sn.id === n.id && quest) {
      const mark = !quest.accepted ? '!' : (quest.observed ? '?' : '');
      if (mark) label(mark, n.x, n.y - 56 - Math.abs(Math.sin(t * 5)) * 4, '#ffd84a', 16);
    }
  } });
  for (const o of players.values()) if (o.seen || o === me) ents.push({ y: o.y + 8, f: () => drawActor(o, t, false) });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.f());

  const now = performance.now();
  for (const [id, b] of bubbles) {
    if (b.until < now) { bubbles.delete(id); continue; }
    const o = players.get(id); if (o) drawBubble(b.text, Math.round(o.x), Math.round(o.y - 52));
  }
  if (me) drawArrow(t);
  drawAmbientWorld(t, x0, y0, x1, y1);
  drawScreenFx(t);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render(now / 1000); if (me) drawMini(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();

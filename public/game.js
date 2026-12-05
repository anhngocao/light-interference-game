(() => {
'use strict';
const { TILE, W, H, STAGES, NPC, STATION } = World;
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
const iMM = (lambdaNm, aMM, DM) => lambdaNm * DM / aMM / 1000;   // i = λD/a  (kết quả mm)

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

/* Thông số thí nghiệm (cục bộ, mỗi người tự chỉnh) */
const exp = { lambda: 600, a: 1.0, D: 2.0, white: false };
const screenTex = document.createElement('canvas'); screenTex.width = 28; screenTex.height = 7 * TILE;
function renderScreenTex() {
  const g = screenTex.getContext('2d'); g.clearRect(0, 0, 28, screenTex.height);
  paintFringes(g, screenTex.height, 16, true, 28, exp);   // 16 px / mm, thấy ±7 mm
}
renderScreenTex();

/* =====================================================================
 *  ĐỒ HỌA PIXEL: tile map (vẽ 1 lần ra canvas ẩn) + sprite nhân vật
 * ===================================================================== */
function rnd(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

function drawTile(c, ch, tx, ty) {
  const x = tx * TILE, y = ty * TILE;
  const grass = () => {
    px(c, x, y, 32, 32, '#4a8f3c');
    for (let i = 0; i < 6; i++) px(c, x + Math.floor(rnd(tx, ty, i) * 15) * 2, y + Math.floor(rnd(tx, ty, i + 9) * 15) * 2, 2, 2, i % 2 ? '#3f7d34' : '#5aa349');
    if (rnd(tx, ty, 77) > 0.94) { px(c, x + 12, y + 12, 2, 2, '#fff'); px(c, x + 14, y + 12, 2, 2, '#ffd84a'); }
  };
  const lab = () => { px(c, x, y, 32, 32, (tx + ty) % 2 ? '#cdd6e2' : '#bcc7d6'); px(c, x, y, 32, 2, 'rgba(255,255,255,.35)'); px(c, x, y, 2, 32, 'rgba(255,255,255,.35)'); };
  const dark = () => { px(c, x, y, 32, 32, '#262a44'); px(c, x, y, 32, 2, '#30355a'); px(c, x, y, 2, 32, '#30355a'); };
  switch (ch) {
    case 'g': grass(); break;
    case 'p':
      px(c, x, y, 32, 32, '#c9a96b');
      for (let i = 0; i < 5; i++) px(c, x + Math.floor(rnd(tx, ty, i + 3) * 15) * 2, y + Math.floor(rnd(tx, ty, i + 5) * 15) * 2, 4, 2, '#b8975a');
      break;
    case 'f': lab(); break;
    case 'y': dark(); break;
    case 'w':
      px(c, x, y, 32, 32, '#5a4a6a');
      for (let r = 0; r < 4; r++) { px(c, x, y + r * 8 + 7, 32, 1, '#3d3050'); for (let k = 0; k < 2; k++) px(c, x + (r % 2) * 8 + k * 16, y + r * 8, 2, 8, '#3d3050'); }
      px(c, x, y, 32, 2, '#7a6a8a');
      break;
    case 'W':
      px(c, x, y, 32, 32, '#2f6fb5');
      for (let i = 0; i < 3; i++) px(c, x + Math.floor(rnd(tx, ty, i) * 12) * 2, y + Math.floor(rnd(tx, ty, i + 4) * 14) * 2, 8, 2, '#5a9ad8');
      break;
    case 't':
      grass();
      px(c, x + 13, y + 20, 6, 10, '#6b4423');
      px(c, x + 4, y + 4, 24, 18, '#2d6a2b'); px(c, x + 8, y, 16, 6, '#2d6a2b');
      px(c, x + 8, y + 6, 6, 4, '#3f8a3a'); px(c, x + 18, y + 12, 6, 4, '#3f8a3a'); px(c, x + 4, y + 18, 24, 4, '#235221');
      break;
    case 'd': lab(); px(c, x + 2, y + 8, 28, 16, '#8a5a2b'); px(c, x + 2, y + 8, 28, 2, '#a8743c'); px(c, x + 2, y + 22, 28, 2, '#6a4220'); break;
    case 'b':
      lab();
      px(c, x, y + 4, 32, 22, '#9b6b3a'); px(c, x, y + 4, 32, 3, '#b8864d'); px(c, x, y + 24, 32, 4, '#6e4a26');
      px(c, x + 8 + (tx % 2) * 10, y + 1, 6, 9, '#9fe3ff'); px(c, x + 8 + (tx % 2) * 10, y + 6, 6, 4, '#4ac0ff');
      break;
    case 'L': dark(); px(c, x + 4, y + 8, 24, 16, '#4a4f6a'); px(c, x + 4, y + 8, 24, 3, '#6b7194'); px(c, x + 26, y + 13, 6, 6, '#ff4040'); break;
    case 'S': dark(); px(c, x + 10, y, 12, 32, '#8d93a8'); px(c, x + 10, y, 3, 32, '#a9aec2'); px(c, x + 19, y, 3, 32, '#6f7488'); break;
    case 'M': dark(); px(c, x, y, 32, 32, '#e6e8f0'); px(c, x, y, 2, 32, '#8a8fa3'); px(c, x + 30, y, 2, 32, '#8a8fa3'); break;
  }
}
const mapCanvas = document.createElement('canvas'); mapCanvas.width = W * TILE; mapCanvas.height = H * TILE;
(function buildMap() {
  const c = mapCanvas.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) drawTile(c, World.tileAt(x, y), x, y);
})();

/* Sprite 16x16 (phóng 2x = 32x32), vẽ bằng code nên không cần file ảnh */
const SHIRTS = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ff6fb5'];
const HAIRS = ['#2b1d0e', '#5a3a1a', '#1a1a1a', '#a0522d', '#d9b44a'];
const spriteCache = new Map();
function makeSprite(shirt, hair, dir, frame, coat) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const g = cv.getContext('2d');
  const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const skin = '#f1c27d', pants = coat ? '#aab3c8' : '#2d3a5a', shoe = '#1a1a1a', shade = 'rgba(0,0,0,.18)';
  const l1 = frame === 1 ? 1 : 0, l2 = frame === 2 ? 1 : 0;
  r(4, 15, 8, 1, 'rgba(0,0,0,.3)');
  if (dir === 'left' || dir === 'right') {
    g.save();
    if (dir === 'right') { g.translate(16, 0); g.scale(-1, 1); }
    const off = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    r(6 + off, 12, 2, 2, pants); r(6 + off, 14, 2, 1, shoe);
    r(8 - off, 12, 2, 2, pants); r(8 - off, 14, 2, 1, shoe);
    r(5, 7, 6, 5, shirt); r(7, 8, 2, 3, shirt); r(7, 8, 2, 3, shade); r(7, 11, 2, 1, skin);
    r(4, 2, 7, 5, skin); r(4, 1, 7, 2, hair); r(8, 2, 3, 5, hair); r(5, 4, 1, 1, '#222');
    g.restore();
  } else {
    r(5, 12, 2, 2 - l1, pants); r(5, 14 - l1, 2, 1, shoe);
    r(9, 12, 2, 2 - l2, pants); r(9, 14 - l2, 2, 1, shoe);
    r(4, 7, 8, 5, shirt); r(3, 7, 1, 4, shirt); r(12, 7, 1, 4, shirt); r(3, 11, 1, 1, skin); r(12, 11, 1, 1, skin);
    if (coat) { r(7, 7, 2, 5, '#dfe5f2'); }
    r(4, 1, 8, 6, skin);
    if (dir === 'down') { r(4, 1, 8, 2, hair); r(4, 3, 1, 2, hair); r(11, 3, 1, 2, hair); r(6, 4, 1, 1, '#222'); r(9, 4, 1, 1, '#222'); }
    else { r(4, 1, 8, 6, hair); r(4, 6, 8, 1, shade); }
  }
  return cv;
}
function getSprite(color, hairIdx, dir, frame, coat) {
  const key = color + hairIdx + dir + frame + (coat ? 'c' : '');
  if (!spriteCache.has(key)) spriteCache.set(key, makeSprite(color, HAIRS[hairIdx], dir, frame, coat));
  return spriteCache.get(key);
}
const hashStr = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };

/* =====================================================================
 *  TRẠNG THÁI & MẠNG
 * ===================================================================== */
const socket = io();
const players = new Map();       // id -> {id,name,color,x,y,tx,ty,dir,moving,score,stage}
let me = null, quest = null, modal = null;   // modal: null | 'dialog' | 'lab' | 'quiz'
const keys = new Set();
let lastSent = '', lastSendAt = 0;

function upsert(p) {
  let o = players.get(p.id);
  if (!o) { o = { id: p.id, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: 'down', moving: false }; players.set(p.id, o); }
  Object.assign(o, { name: p.name, color: p.color, score: p.score, stage: p.stage });
  if (p.x !== undefined && o.id !== (me && me.id) && !o.seen) { o.x = o.tx = p.x; o.y = o.ty = p.y; o.dir = p.dir || 'down'; o.seen = true; }
  return o;
}

$('join-form').addEventListener('submit', e => {
  e.preventDefault();
  socket.emit('join', { name: $('name').value });
});
try { $('name').value = localStorage.getItem('yg-name') || ''; } catch (_) {}

socket.on('join:error', msg => { $('join-err').textContent = msg; });
socket.on('joined', d => {
  try { localStorage.setItem('yg-name', d.me.name); } catch (_) {}
  me = upsert(d.me); me.seen = true;
  quest = d.quest;
  applyRoster(d.roster);
  $('join').classList.add('hidden');
  ['hud-quest', 'hud-board', 'help'].forEach(id => $(id).classList.remove('hidden'));
  cam.x = me.x - vw / 2; cam.y = me.y - vh / 2;
  updateQuestHud();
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
socket.on('disconnect', () => toast('Mất kết nối server. Đang thử kết nối lại...', 'err'));

let toastTimer;
function toast(text, type) {
  const t = $('toast'); t.textContent = text; t.className = type || 'ok'; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}

/* =====================================================================
 *  NHIỆM VỤ: HUD, mục tiêu, tương tác
 * ===================================================================== */
const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
const targetText = t => `λ = ${t.lambda} nm, a = ${fmt(t.a)} mm, D = ${fmt(t.D)} m`;

function updateQuestHud() {
  if (!quest) return;
  const ul = $('q-steps'); ul.textContent = '';
  const add = (text, cls) => { const li = document.createElement('li'); li.textContent = text; li.className = cls; ul.appendChild(li); };
  if (quest.finished) {
    $('q-head').textContent = 'Hoàn thành tất cả nhiệm vụ!';
    add('Bạn đã vượt qua cả ' + STAGES.length + ' chặng.', 'done');
  } else {
    const s = STAGES[quest.stage];
    $('q-head').textContent = `Nhiệm vụ ${quest.stage + 1}/${STAGES.length}: ${s.title}`;
    if (!quest.started) {
      add('Gặp GS. Young trong phòng thí nghiệm để nhận nhiệm vụ', 'now');
    } else {
      add(`Tại Trạm Y-âng, đặt ${targetText(s.target)} rồi ghi nhận`, quest.observed ? 'done' : 'now');
      add(`Đi tới: ${s.dest.name}`, quest.observed ? 'now' : '');
      add('Trả lời câu hỏi', '');
    }
  }
  $('q-score').textContent = 'Điểm: ' + quest.score;
}
function objective() {
  if (!quest || quest.finished) return null;
  if (!quest.started) return NPC;
  if (!quest.observed) return STATION;
  return STAGES[quest.stage].dest;
}
function interactionTarget() {
  if (!me || !quest) return null;
  const near = (o, r) => Math.hypot(me.x - o.x, me.y - o.y) < r;
  if (!quest.finished && quest.started && quest.observed) {
    const d = STAGES[quest.stage].dest;
    if (near(d, 64)) return { type: 'dest', text: `Nhấn E: trả lời câu hỏi tại ${d.name}` };
  }
  if (near(NPC, 56)) return { type: 'npc', text: 'Nhấn E: nói chuyện với GS. Young' };
  if (near(STATION, STATION.r)) return { type: 'station', text: 'Nhấn E: vận hành thí nghiệm Y-âng' };
  return null;
}
function interact() {
  const t = interactionTarget(); if (!t || modal) return;
  if (t.type === 'npc') openDialog();
  else if (t.type === 'station') openLab();
  else if (t.type === 'dest') socket.emit('quest:arrive');
}

/* ---- Cửa sổ ---- */
function openModal(name) { modal = name; keys.clear(); $(name === 'dialog' ? 'dialog' : name).classList.remove('hidden'); }
function closeModal() {
  if (modal === 'quiz') socket.emit('quest:cancel');
  if (modal) $(modal).classList.add('hidden');
  modal = null;
}
function openDialog() {
  const ok = $('dlg-ok'); $('dlg-title').textContent = 'GS. Young';
  ok.classList.remove('hidden');
  if (quest.finished) {
    $('dlg-text').textContent = 'Xuất sắc! Em đã hoàn thành mọi chặng. Hãy xem tên mình trên bảng xếp hạng nhé.';
    ok.classList.add('hidden');
  } else if (!quest.started) {
    $('dlg-text').textContent = 'Chào em! Ánh sáng cũng là sóng, và hai sóng kết hợp sẽ giao thoa: chỗ cộng hưởng cho vân sáng, chỗ triệt tiêu cho vân tối. Em hãy sang Trạm khe Y-âng, chỉnh thông số theo yêu cầu, rồi tới địa điểm được đánh dấu để trả lời câu hỏi. Sẵn sàng chưa?';
    ok.textContent = 'Nhận nhiệm vụ'; ok.onclick = () => { socket.emit('quest:start'); closeModal(); };
  } else {
    const s = STAGES[quest.stage];
    $('dlg-text').textContent = `Nhiệm vụ hiện tại: ${s.title}. Ở Trạm Y-âng hãy đặt ${targetText(s.target)}, ghi nhận kết quả, rồi tới ${s.dest.name}. Gợi ý: i = λD/a, vân sáng x = k·i, vân tối x = (k + ½)·i.`;
    ok.textContent = 'Đã hiểu'; ok.onclick = closeModal;
  }
  openModal('dialog');
}
$('dlg-close').onclick = closeModal;

/* ---- Thí nghiệm Y-âng ---- */
const fringeCv = $('fringe'), fringeCtx = fringeCv.getContext('2d');
function openLab() { refreshLab(); openModal('lab'); }
function refreshLab() {
  const t = $('lab-target');
  if (quest.finished) { t.textContent = 'Bạn đã hoàn thành mọi nhiệm vụ. Cứ thoải mái thử nghiệm!'; t.className = 'target ok'; }
  else if (!quest.started) { t.textContent = 'Hãy gặp GS. Young để nhận nhiệm vụ rồi quay lại ghi nhận kết quả.'; t.className = 'target'; }
  else { t.textContent = 'Yêu cầu: ' + targetText(STAGES[quest.stage].target) + (quest.observed ? '  ✔ đã ghi nhận' : ''); t.className = 'target' + (quest.observed ? ' ok' : ''); }
  $('lab-observe').disabled = quest.finished || !quest.started || quest.observed;
  $('s-lambda').value = exp.lambda; $('s-a').value = exp.a; $('s-D').value = exp.D; $('s-white').checked = exp.white;
  $('s-lambda').disabled = exp.white;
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
  g.fillStyle = '#fff'; g.font = '10px monospace'; g.textAlign = 'center';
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
    const b = document.createElement('button'); b.textContent = String.fromCharCode(65 + i) + '. ' + t;
    b.onclick = () => { if (!quizLocked) socket.emit('quest:answer', i); };
    b.dataset.i = i; box.appendChild(b);
  });
  $('quiz-msg').textContent = ''; $('quiz-msg').className = '';
  $('quiz-next').classList.add('hidden');
  openModal('quiz');
}
function onResult(r) {
  const msg = $('quiz-msg');
  quest = { stage: r.stage, started: r.started, observed: r.observed, finished: r.finished, score: r.score };
  if (r.correct) {
    quizLocked = true;
    const btns = [...document.querySelectorAll('#quiz-opts button')]; btns.forEach(b => b.disabled = true);
    msg.className = 'ok'; msg.textContent = `Chính xác! +${r.points} điểm. ${r.explanation}`;
    const nx = $('quiz-next'); nx.classList.remove('hidden');
    nx.textContent = r.finished ? 'Hoàn thành!' : 'Chặng tiếp theo';
    nx.onclick = () => { closeModal(); toast(r.finished ? 'Bạn đã hoàn thành mọi nhiệm vụ!' : 'Chặng mới đã mở khóa. Hãy gặp Trạm Y-âng!', 'ok'); };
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
addEventListener('keydown', e => {
  if (!me) return;
  if (e.code === 'Escape') { closeModal(); return; }
  if (modal || (e.target && e.target.tagName === 'INPUT')) return;
  if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
  else if (e.code === 'KeyE' && !e.repeat) interact();
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
addEventListener('blur', () => keys.clear());

function update(dt) {
  // nội suy người chơi khác
  for (const o of players.values()) {
    if (o === me) continue;
    const k = Math.min(1, dt * 12);
    o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k;
  }
  if (!me) return;
  let dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  let dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
  me.moving = !!(dx || dy);
  if (dx) me.dir = dx > 0 ? 'right' : 'left'; else if (dy) me.dir = dy > 0 ? 'down' : 'up';
  if (me.moving) {
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    const nx = me.x + dx * SPEED * dt; if (!World.blocked(nx, me.y)) me.x = nx;
    const ny = me.y + dy * SPEED * dt; if (!World.blocked(me.x, ny)) me.y = ny;
  }
  // gửi vị trí ~20 lần/giây khi di chuyển, và 1 lần khi dừng
  const now = performance.now();
  const sig = `${me.moving}|${me.dir}|${Math.round(me.x)}|${Math.round(me.y)}`;
  if (sig !== lastSent && now - lastSendAt > 50) {
    socket.emit('move', { x: me.x, y: me.y, dir: me.dir, moving: me.moving });
    lastSent = sig; lastSendAt = now;
  }
  // camera mượt, kẹp trong biên map
  const tx = me.x - vw / 2, ty = me.y - vh / 2, k = Math.min(1, dt * 8);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  const mw = W * TILE, mh = H * TILE;
  cam.x = mw <= vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, cam.x));
  cam.y = mh <= vh ? (mh - vh) / 2 : Math.max(0, Math.min(mh - vh, cam.y));
  // gợi ý tương tác
  const t = interactionTarget(), pr = $('prompt');
  if (t && !modal) { pr.textContent = t.text; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
}
const cam = { x: 0, y: 0 };

/* =====================================================================
 *  VẼ
 * ===================================================================== */
function label(text, x, y, color) {
  ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(text, x, y);
  ctx.fillStyle = color || '#fff'; ctx.fillText(text, x, y);
}
function drawDest(d, active, t) {
  const x = d.x, y = d.y;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 16, y + 8, 32, 6);
  if (d.kind === 'pad') { px(ctx, x - 18, y - 4, 36, 18, '#8a8fa3'); px(ctx, x - 18, y - 4, 36, 4, '#aab0c4'); px(ctx, x - 12, y - 14, 8, 10, '#9fe3ff'); px(ctx, x + 2, y - 10, 10, 6, '#ffd84a'); }
  else if (d.kind === 'gate') { px(ctx, x - 22, y - 28, 8, 40, '#8a8fa3'); px(ctx, x + 14, y - 28, 8, 40, '#8a8fa3'); px(ctx, x - 24, y - 32, 48, 8, '#aab0c4'); px(ctx, x - 14, y - 24, 28, 3, active ? '#ffd84a' : '#5a6080'); }
  else if (d.kind === 'tower') { px(ctx, x - 12, y - 34, 24, 48, '#8a8fa3'); px(ctx, x - 12, y - 34, 6, 48, '#aab0c4'); px(ctx, x - 16, y - 42, 32, 10, '#6f7488'); px(ctx, x - 4, y - 24, 8, 10, '#12152b'); }
  else if (d.kind === 'npc') { ctx.drawImage(getSprite('#f2f4f8', 4, 'down', 0, true), x - 16, y - 24, 32, 32); }
  if (active) {
    const r = 22 + Math.sin(t * 4) * 3;
    ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -t * 20;
    ctx.strokeRect(x - r, y - r + 6, r * 2, r * 2); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,216,74,.22)'; ctx.fillRect(x - 5, y - 110, 10, 100);
    label('▼ ' + d.name, x, y - 48 - (d.kind === 'tower' ? 8 : 0), '#ffd84a');
  } else label(d.name, x, y - 40, 'rgba(255,255,255,.55)');
}
function drawPlayer(o, t) {
  const idx = hashStr(o.name || o.id);
  const frame = o.moving ? 1 + (Math.floor(t * 8) % 2) : 0;
  ctx.drawImage(getSprite(o.color || SHIRTS[0], idx % HAIRS.length, o.dir, frame), Math.round(o.x - 16), Math.round(o.y - 24), 32, 32);
  label(o.name || '...', Math.round(o.x), Math.round(o.y - 28), o === me ? '#ffd84a' : '#fff');
}
function drawLight(t) {
  const lc = exp.white ? [255, 255, 255] : wl2rgb(exp.lambda);
  const col = a => `rgba(${lc[0]},${lc[1]},${lc[2]},${a})`;
  const cy = 6.5 * TILE;
  ctx.fillStyle = col(.9); ctx.fillRect(19 * TILE, cy - 2, 4 * TILE, 4);              // tia từ nguồn tới hai khe
  ctx.fillStyle = col(.25); ctx.fillRect(19 * TILE, cy - 5, 4 * TILE, 10);
  ctx.fillStyle = col(1);
  ctx.fillRect(23.5 * TILE - 2, cy - 11, 4, 3); ctx.fillRect(23.5 * TILE - 2, cy + 8, 4, 3);   // hai khe
  for (const sy of [cy - 10, cy + 10]) {                                              // hai chùm sáng nhiễu xạ tới màn
    ctx.fillStyle = col(.10 + 0.02 * Math.sin(t * 3));
    ctx.beginPath(); ctx.moveTo(24 * TILE, sy); ctx.lineTo(31 * TILE, 3 * TILE); ctx.lineTo(31 * TILE, 10 * TILE); ctx.closePath(); ctx.fill();
  }
  ctx.drawImage(screenTex, 31 * TILE + 2, 3 * TILE);                                  // vân giao thoa trên màn
}
function drawArrow(t) {
  const o = objective(); if (!o || !me) return;
  const dx = o.x - me.x, dy = o.y - me.y, d = Math.hypot(dx, dy);
  if (d < 80) return;
  const a = Math.atan2(dy, dx), r = 34 + Math.sin(t * 6) * 2;
  ctx.save(); ctx.translate(me.x + Math.cos(a) * r, me.y + Math.sin(a) * r); ctx.rotate(a);
  ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -7); ctx.lineTo(-1, 0); ctx.lineTo(-4, 7); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.restore();
}
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#12152b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const cx = Math.round(cam.x), cy = Math.round(cam.y);
  ctx.translate(-cx, -cy);
  ctx.drawImage(mapCanvas, 0, 0);
  if (!me) return;

  drawLight(t);
  label('PHÒNG THÍ NGHIỆM QUANG HỌC', 8 * TILE, 2.3 * TILE, '#1b1f3d');
  label('TRẠM KHE Y-ÂNG', 24.5 * TILE, 2.3 * TILE, '#9fe3ff');
  label('nguồn', 18.5 * TILE, 5.6 * TILE, '#ffb0b0'); label('2 khe', 23.5 * TILE, 2.7 * TILE, '#cfd4ea'); label('màn', 31.5 * TILE, 2.7 * TILE, '#cfd4ea');

  const obj = objective(), activeDest = quest && quest.started && quest.observed && !quest.finished ? STAGES[quest.stage].dest : null;
  STAGES.forEach(s => drawDest(s.dest, s.dest === activeDest, t));

  // NPC giáo sư (vẽ cùng lượt với người chơi để sắp xếp theo y)
  const ents = [...players.values()].filter(o => o.seen || o === me).map(o => ({ y: o.y, f: () => drawPlayer(o, t) }));
  ents.push({ y: NPC.y, f: () => {
    ctx.drawImage(getSprite('#f2f4f8', 4, 'down', 0, true), NPC.x - 16, NPC.y - 24, 32, 32);
    label(NPC.name, NPC.x, NPC.y - 28, '#9fe3ff');
    if (quest && !quest.started) label('!', NPC.x, NPC.y - 40 - Math.abs(Math.sin(t * 5)) * 4, '#ffd84a');
  } });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.f());
  if (obj) drawArrow(t);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();

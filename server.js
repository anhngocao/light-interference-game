'use strict';
/* Server chung duy nhất cho mọi người chơi.
 * - Đồng bộ: vị trí, ngoại hình, chat, emote, bàn thí nghiệm dùng chung, bảng xếp hạng
 * - Server là "nguồn sự thật": đáp án, chấm thử thách, chấm giờ Đấu trí đều ở server
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');
const World = require('./shared/world');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 25000 });

app.use('/shared', express.static(path.join(__dirname, 'shared')));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.json({ ok: true, online: players.size }));

/* ---------- Playlist nhạc độc quyền của chủ game: đặt file .mp3/.ogg/.wav vào public/music/ ---------- */
const MUSIC_DIR = path.join(__dirname, 'public', 'music');
const MUSIC_EXT = new Set(['.mp3', '.ogg', '.wav']);
try { fs.mkdirSync(MUSIC_DIR, { recursive: true }); } catch (_) {}
function listMusic() {
  try {
    return fs.readdirSync(MUSIC_DIR, { withFileTypes: true })
      .filter(d => d.isFile() && !d.name.startsWith('.') && MUSIC_EXT.has(path.extname(d.name).toLowerCase()))
      .map(d => d.name)
      .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' }));
  } catch (_) { return []; }              // thư mục chưa có / không đọc được -> client dùng nhạc Web Audio mặc định
}
app.get('/api/playlist', (req, res) => {
  const tracks = listMusic().map(f => ({ file: f, title: path.basename(f, path.extname(f)), url: '/music/' + encodeURIComponent(f) }));
  res.set('Cache-Control', 'no-store');
  res.json({ tracks });
});

/* ---------- Lưu tiến độ trên trình duyệt: token có chữ ký HMAC nên không thể sửa điểm bằng tay ---------- */
function loadSecret() {
  if (process.env.SAVE_SECRET) return process.env.SAVE_SECRET;
  const file = path.join(__dirname, '.save-secret');
  try { const v = fs.readFileSync(file, 'utf8').trim(); if (v) return v; } catch (_) {}
  const sec = crypto.randomBytes(32).toString('hex');
  try { fs.writeFileSync(file, sec, { mode: 0o600 }); }
  catch (_) { console.warn('[cảnh báo] Không ghi được .save-secret: thành tích lưu trên trình duyệt sẽ mất khi server khởi động lại. Hãy đặt biến môi trường SAVE_SECRET.'); }
  return sec;
}
const SECRET = loadSecret();
const hmac = body => crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
const sign = payload => { const body = Buffer.from(JSON.stringify(payload)).toString('base64url'); return body + '.' + hmac(body); };
function verify(token) {
  try {
    const [body, sig] = String(token).split('.');
    if (!body || !sig) return null;
    const a = Buffer.from(sig), b = Buffer.from(hmac(body));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch (_) { return null; }
}

/* ---------- Câu hỏi nhiệm vụ cơ bản (phần tử n ứng với chặng n) ---------- */
const QUESTIONS = [
  { q: 'Trong thí nghiệm bạn vừa ghi nhận (λ = 0,6 µm; a = 1 mm; D = 2 m), khoảng vân i bằng bao nhiêu?',
    options: ['0,3 mm', '0,6 mm', '1,2 mm', '2,4 mm'], answer: 2,
    hint: 'Dùng công thức i = λD/a và đổi đơn vị về mét.',
    explain: 'i = λD/a = (0,6·10⁻⁶ × 2) / 10⁻³ = 1,2·10⁻³ m = 1,2 mm.' },
  { q: 'Với i = 1,5 mm (λ = 500 nm; a = 0,5 mm; D = 1,5 m), vân sáng bậc 3 cách vân sáng trung tâm một đoạn:',
    options: ['3,0 mm', '3,75 mm', '4,5 mm', '6,0 mm'], answer: 2,
    hint: 'Vị trí vân sáng: x = k·i.',
    explain: 'x_s = k·i = 3 × 1,5 = 4,5 mm. (3,75 mm là vị trí vân tối thứ 3: x = (2 + ½)·i.)' },
  { q: 'Tại điểm M trên màn có vân tối khi hiệu đường đi d₂ − d₁ của hai sóng kết hợp thỏa mãn:',
    options: ['d₂ − d₁ = kλ', 'd₂ − d₁ = (k + ½)λ', 'd₂ − d₁ = kλ/2', 'd₂ − d₁ = (2k + 1)λ'], answer: 1,
    hint: 'Vân tối: hai sóng gặp nhau ngược pha.',
    explain: 'Hai sóng ngược pha khi hiệu đường đi bằng số bán nguyên lần bước sóng: d₂ − d₁ = (k + ½)λ. Vân sáng ứng với d₂ − d₁ = kλ.' },
  { q: 'Giữ nguyên λ và D, nếu tăng khoảng cách giữa hai khe a lên gấp đôi thì khoảng vân i sẽ:',
    options: ['giảm đi một nửa', 'tăng gấp đôi', 'không đổi', 'tăng gấp bốn'], answer: 0,
    hint: 'i tỉ lệ nghịch với a.',
    explain: 'i = λD/a nên i tỉ lệ nghịch với a. a tăng 2 lần thì i giảm 2 lần.' },
  { q: 'Chiếu ánh sáng trắng vào hai khe Y-âng, hình ảnh quan sát được trên màn là:',
    options: ['Tất cả các vân đều màu trắng, xen kẽ các vân tối',
      'Vân trung tâm màu đỏ, hai bên là các dải màu, màu tím ở xa vân trung tâm hơn màu đỏ',
      'Không quan sát được giao thoa vì ánh sáng trắng không kết hợp',
      'Vân trung tâm màu trắng, hai bên là các dải màu như cầu vồng, màu tím gần vân trung tâm hơn màu đỏ'], answer: 3,
    hint: 'Ánh sáng trắng gồm nhiều màu; i phụ thuộc λ.',
    explain: 'Vân sáng trung tâm của mọi màu trùng nhau nên có màu trắng. Do λ_tím < λ_đỏ nên i_tím < i_đỏ: vạch tím nằm gần vân trung tâm hơn, vạch đỏ nằm xa hơn.' }
];

/* ---------- Ngân hàng "Đấu trí Giao thoa" (mỗi ván bốc ngẫu nhiên 5 câu, đảo thứ tự đáp án) ---------- */
const DUEL_BANK = [
  { q: 'Hiện tượng giao thoa ánh sáng chứng tỏ ánh sáng có tính chất nào?', o: ['Tính chất sóng', 'Tính chất hạt', 'Tính chất từ', 'Tính chất nhiệt'], a: 0 },
  { q: 'Hai nguồn sáng kết hợp là hai nguồn có:', o: ['cùng biên độ', 'cùng tần số và hiệu số pha không đổi', 'cùng màu sắc', 'cùng cường độ sáng'], a: 1 },
  { q: 'Công thức tính khoảng vân trong thí nghiệm Y-âng là:', o: ['i = λD/a', 'i = λa/D', 'i = aD/λ', 'i = D/(λa)'], a: 0 },
  { q: 'Vị trí vân sáng bậc k được xác định bởi:', o: ['x = (k + ½)λD/a', 'x = kλD/a', 'x = kλa/D', 'x = kD/(λa)'], a: 1 },
  { q: 'Vân tối thứ nhất (k = 0) cách vân trung tâm một đoạn:', o: ['i', 'i/2', '2i', 'i/4'], a: 1 },
  { q: 'Tăng khoảng cách tới màn D lên 2 lần (giữ λ, a) thì khoảng vân:', o: ['giảm 2 lần', 'không đổi', 'tăng 2 lần', 'tăng 4 lần'], a: 2 },
  { q: 'Thay ánh sáng đỏ bằng ánh sáng lam (giữ a, D), khoảng vân sẽ:', o: ['tăng', 'giảm', 'không đổi', 'biến mất'], a: 1 },
  { q: 'Vân sáng trung tâm khi chiếu ánh sáng trắng có màu:', o: ['đỏ', 'tím', 'trắng', 'lục'], a: 2 },
  { q: 'Tại vân sáng, hiệu đường đi d₂ − d₁ bằng:', o: ['kλ', '(k + ½)λ', 'kλ/2', 'λ/4'], a: 0 },
  { q: 'Đơn vị của khoảng vân i trong hệ SI là:', o: ['mét (m)', 'giây (s)', 'hertz (Hz)', 'jun (J)'], a: 0 },
  { q: 'Ánh sáng nhìn thấy có bước sóng trong khoảng:', o: ['380 – 760 nm', '10 – 100 nm', '1 – 10 mm', '1 – 10 m'], a: 0 },
  { q: 'Với i = 2 mm, khoảng cách giữa 5 vân sáng liên tiếp là:', o: ['4 mm', '8 mm', '10 mm', '2 mm'], a: 1 },
  { q: 'Trong thí nghiệm Y-âng, nếu che một trong hai khe thì trên màn:', o: ['vân sáng đậm hơn', 'không còn hiện tượng giao thoa', 'vân dịch chuyển', 'xuất hiện toàn vân tối'], a: 1 },
  { q: 'Ánh sáng đơn sắc là ánh sáng:', o: ['có một bước sóng xác định', 'gồm bảy màu', 'không bị khúc xạ', 'luôn có màu trắng'], a: 0 },
  { q: 'Khi ánh sáng đơn sắc truyền từ không khí vào nước, đại lượng nào không đổi?', o: ['Tần số', 'Bước sóng', 'Tốc độ truyền', 'Chiết suất'], a: 0 },
  { q: 'Tăng khoảng cách hai khe a, các vân trên màn sẽ:', o: ['xa nhau hơn', 'sít lại gần nhau hơn', 'không đổi', 'biến mất'], a: 1 },
  { q: 'Với λ = 500 nm, a = 1 mm, D = 2 m, khoảng vân là:', o: ['0,5 mm', '1 mm', '2 mm', '4 mm'], a: 1 },
  { q: 'Trong ánh sáng nhìn thấy, màu nào có bước sóng dài nhất?', o: ['Tím', 'Lục', 'Vàng', 'Đỏ'], a: 3 },
  { q: 'Khoảng vân của ánh sáng đỏ so với ánh sáng lục (cùng a, D) thì:', o: ['nhỏ hơn', 'lớn hơn', 'bằng nhau', 'bằng 0'], a: 1 },
  { q: 'Điều kiện để quan sát được vân giao thoa ổn định là hai sóng phải:', o: ['kết hợp', 'bất kỳ', 'khác tần số', 'khác chiều truyền'], a: 0 }
];
const DUEL_N = 5, DUEL_LIMIT = 15000, DUEL_COOLDOWN = 20000;

/* ---------- Trạng thái ---------- */
const DIRS = ['up', 'down', 'left', 'right'];
const MAX_SPEED = 150;                 // px/giây (client đi 110) – chừa dung sai mạng
const players = new Map();             // socket.id -> người chơi đang online
const saved = new Map();               // tên(lowercase) -> tiến độ & điểm (giữ khi thoát/vào lại, mất khi tắt server)
const TOTAL = World.STAGES.length, PUZ = World.PUZZLES;
let bench = null;                      // bàn thí nghiệm dùng chung: {id,name,lambda,a,D,white,t}
const seatOwner = new Map();           // id chỗ ngồi -> id người chơi
const EPOCH = Date.now(), DAY_MS = Math.max(0.5, Number(process.env.DAY_MINUTES) || World.CLOCK.DAY_MINUTES) * 60000;   // đồng hồ ngày-đêm chung
const HOLD_MS = 12000, HOLD_RANGE = 170, HUG_MS = 3200, HUG_ASK_MS = 10000;

const dist = (p, o) => Math.hypot(p.x - o.x, p.y - o.y);
const publicPlayer = p => ({ id: p.id, name: p.name, look: p.look, x: p.x, y: p.y, dir: p.dir, score: p.score, stage: p.stage, badges: p.badges.size, sit: p.sit ? 1 : 0 });
const questState = p => ({ stage: p.stage, accepted: p.accepted, observed: p.observed, finished: p.stage >= TOTAL,
  score: p.score, adv: p.adv, advTotal: PUZ.length, badges: [...p.badges] });
const benchPublic = () => bench ? { id: bench.id, name: bench.name, lambda: bench.lambda, a: bench.a, D: bench.D, white: bench.white } : null;
const stageNpc = p => World.npcById(World.STAGES[p.stage].npc);
const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

function persist(p) {
  const rec = { name: p.name, score: p.score, stage: p.stage, accepted: p.accepted, adv: p.adv, badges: [...p.badges], duels: p.duels };
  saved.set(p.name.toLowerCase(), rec);
  if (p.sock) p.sock.emit('save', { token: sign({ v: 1, n: p.name.toLowerCase(), score: rec.score, stage: rec.stage, accepted: rec.accepted, adv: rec.adv, badges: rec.badges, duels: rec.duels }) });
}
/* Kiểm tra dữ liệu trong token: chỉ nhận giá trị hợp lệ */
function cleanSaved(t) {
  const known = new Set(World.BADGES.map(b => b.id));
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (!t || t.v !== 1 || !int(t.score, 0, 1000000) || !int(t.stage, 0, World.STAGES.length) || !int(t.adv, 0, World.PUZZLES.length)) return null;
  return { score: t.score, stage: t.stage, accepted: !!t.accepted && t.stage < World.STAGES.length, adv: t.adv,
    badges: (Array.isArray(t.badges) ? t.badges : []).filter(b => known.has(b)), duels: int(t.duels, 0, 100000) ? t.duels : 0 };
}
/* Bảng xếp hạng tính trên mọi người từng chơi (cả người đã thoát) */
function leaderboard() {
  const online = new Set([...players.values()].map(p => p.name.toLowerCase()));
  return [...saved.values()].filter(s => s.score > 0 || online.has(s.name.toLowerCase()))
    .sort((a, b) => b.score - a.score || b.badges.length - a.badges.length || a.name.localeCompare(b.name))
    .slice(0, 10)
    .map(s => ({ name: s.name, score: s.score, stage: s.stage, adv: s.adv, badges: s.badges.length, online: online.has(s.name.toLowerCase()) }));
}
const roster = () => ({ online: players.size, players: [...players.values()].map(publicPlayer), board: leaderboard() });
const broadcastRoster = () => io.emit('roster', roster());

function cleanName(raw) {
  const n = String(raw || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14);
  return n || 'HS' + Math.floor(1000 + Math.random() * 9000);
}
/* Kiểm tra ngoại hình do client gửi: chỉ nhận số nguyên trong giới hạn */
function cleanLook(raw) {
  const L = Object.assign({}, World.DEFAULT_LOOK), r = raw && typeof raw === 'object' ? raw : {};
  for (const k of Object.keys(World.LIMITS)) {
    const v = Number(r[k]);
    if (Number.isInteger(v) && v >= 0 && v < World.LIMITS[k]) L[k] = v;
  }
  L.print = String(r.print === undefined ? L.print : r.print).replace(/[^0-9]/g, '').slice(0, 2);
  return L;
}
const numIn = (v, lo, hi) => Number.isFinite(+v) && +v >= lo && +v <= hi;

/* Đứng dậy: đặt người chơi ra phía trước ghế (nếu bị chặn thì thử các ô lân cận) */
function standUp(p) {
  if (!p.sit) return;
  const seat = World.SEATS.find(s => s.id === p.sit);
  seatOwner.delete(p.sit); p.sit = null;
  let ex = p.x, ey = p.y;
  if (seat) {
    const tries = [[seat.exitX, seat.exitY], [seat.x, seat.y + 32], [seat.x, seat.y - 32], [seat.x + 32, seat.y], [seat.x - 32, seat.y]];
    for (const [tx, ty] of tries) if (!World.blocked(tx, ty)) { ex = tx; ey = ty; break; }
  }
  p.x = ex; p.y = ey; p.lastMove = Date.now();
  if (p.sock) { p.sock.emit('snap', { x: ex, y: ey }); p.sock.emit('sit:off', {}); }
}
function endHold(leaderId, reason) {
  const L = players.get(leaderId); if (!L || !L.hold) return;
  const fid = L.hold, F = players.get(fid);
  L.hold = null;
  if (F) { F.heldBy = null; F.moving = false; F.lastMove = Date.now(); if (F.sock) F.sock.emit('snap', { x: F.x, y: F.y }); }   // trả quyền điều khiển: client khớp đúng vị trí server
  io.emit('hold', { a: leaderId, b: fid, on: false, reason });
}
/* Hai người quay mặt vào nhau, kéo sát lại, đứng yên ~3 giây; server giữ toạ độ để mọi máy thấy giống nhau */
function startHug(a, b) {
  const now = Date.now();
  if (a.hold) endHold(a.id, 'hug'); if (a.heldBy) endHold(a.heldBy, 'hug');
  if (b.hold) endHold(b.id, 'hug'); if (b.heldBy) endHold(b.heldBy, 'hug');
  let dx = b.x - a.x, dy = b.y - a.y; const L = Math.hypot(dx, dy);
  if (L < 1) { dx = 1; dy = 0; }
  const horiz = Math.abs(dx) >= Math.abs(dy);
  a.dir = horiz ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  b.dir = horiz ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'up' : 'down');
  if (!a.sit && !b.sit && L > 1) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ux = dx / L, uy = dy / L;
    const ax = mx - ux * 15, ay = my - uy * 15, bx = mx + ux * 15, by = my + uy * 15;
    if (!World.blocked(ax, ay) && !World.blocked(bx, by)) { a.x = ax; a.y = ay; b.x = bx; b.y = by; }
  }
  a.moving = b.moving = false; a.lastMove = b.lastMove = now;
  a.frozenUntil = b.frozenUntil = now + HUG_MS; a.hugCd = b.hugCd = now + HUG_MS + 1000;
  io.emit('hug:go', { a: a.id, b: b.id, ms: HUG_MS, ax: a.x, ay: a.y, bx: b.x, by: b.y, ad: a.dir, bd: b.dir });
  a.sock.emit('snap', { x: a.x, y: a.y }); b.sock.emit('snap', { x: b.x, y: b.y });
}

io.on('connection', socket => {
  let p = null;
  /* Mọi handler bọc try/catch để một gói tin lỗi không làm sập server */
  const on = (ev, fn) => socket.on(ev, (...a) => { try { fn(...a); } catch (e) { console.error('[lỗi]', ev, e); } });
  const award = id => { if (p.badges.has(id)) return false; p.badges.add(id); socket.emit('badge', { id }); return true; };
  const checkBadges = () => {
    if (p.stage >= 1) award('rookie'); if (p.stage >= TOTAL) award('basic');
    if (p.adv >= 3) award('colors'); if (p.adv >= PUZ.length) award('master');
  };
  const sendState = () => socket.emit('quest:state', questState(p));

  on('join', data => {
    if (p) return;
    const name = cleanName(data && data.name);
    if ([...players.values()].some(o => o.name.toLowerCase() === name.toLowerCase())) {
      socket.emit('join:error', 'Tên "' + name + '" đang có người dùng. Hãy chọn tên khác.');
      return;
    }
    const key = name.toLowerCase();
    let prev = saved.get(key) || null, restored = false;
    const tk = data && data.save ? verify(data.save) : null;                 // thành tích lưu trong trình duyệt (còn nguyên cả khi server khởi động lại)
    if (tk && tk.n === key) {
      const c = cleanSaved(tk);
      if (c && (!prev || c.score > prev.score || (c.score === prev.score && c.stage + c.adv > prev.stage + (prev.adv || 0)))) { prev = c; restored = true; }
    }
    prev = prev || { score: 0, stage: 0, accepted: false, adv: 0, badges: [], duels: 0 };
    p = {
      id: socket.id, name, look: cleanLook(data && data.look),
      x: World.SPAWN.x + (Math.random() - 0.5) * 60, y: World.SPAWN.y + (Math.random() - 0.5) * 30,
      dir: 'down', moving: false, lastMove: Date.now(), lastChat: 0, lastEmote: 0,
      score: prev.score, stage: prev.stage, accepted: prev.accepted, adv: prev.adv || 0,
      badges: new Set(prev.badges || []), duels: prev.duels || 0,
      observed: false, asking: false, wrong: 0, duel: null, duelCd: 0,
      sock: socket, sit: null, hold: null, heldBy: null, holdUntil: 0, frozenUntil: 0, hugFrom: null, hugFromUntil: 0, hugCd: 0, holdCd: 0
    };
    if (World.blocked(p.x, p.y)) { p.x = World.SPAWN.x; p.y = World.SPAWN.y; }
    players.set(socket.id, p);
    persist(p);
    socket.emit('joined', { me: publicPlayer(p), quest: questState(p), roster: roster(), bench: benchPublic(), restored,
      clock: { now: Date.now(), epoch: EPOCH, day: DAY_MS, start: World.CLOCK.START_HOUR } });
    broadcastRoster();
    console.log(`[+] ${name} vào làng (${players.size} online)`);
  });

  on('move', m => {
    if (!p || !m) return;
    const x = +m.x, y = +m.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const now = Date.now();
    if (p.sit || p.heldBy || now < p.frozenUntil) return;      // đang ngồi / đang bị dắt / đang ôm: vị trí do server giữ
    const dt = Math.min(1, (now - p.lastMove) / 1000);
    p.lastMove = now;
    if (Math.hypot(x - p.x, y - p.y) > MAX_SPEED * dt + 16 || World.blocked(x, y)) {
      socket.emit('snap', { x: p.x, y: p.y });   // vị trí không hợp lệ -> kéo client về
      return;
    }
    p.x = x; p.y = y;
    if (DIRS.includes(m.dir)) p.dir = m.dir;
    p.moving = !!m.moving;
  });

  /* ----- Nhiệm vụ cơ bản: gặp NPC nhận việc -> thí nghiệm -> quay lại NPC trả lời ----- */
  on('quest:accept', () => {
    if (!p || p.stage >= TOTAL || p.accepted) return;
    if (dist(p, stageNpc(p)) > 100) return socket.emit('toast', { type: 'err', text: 'Bạn đứng quá xa người dân làng này.' });
    p.accepted = true; persist(p); sendState();
    socket.emit('toast', { type: 'ok', text: 'Đã nhận nhiệm vụ! Hãy tới Nhà thí nghiệm Y-âng.' });
  });

  on('quest:observe', e => {
    if (!p || !e) return;
    if (!p.accepted) return socket.emit('toast', { type: 'err', text: 'Hãy gặp dân làng để nhận nhiệm vụ trước.' });
    if (p.stage >= TOTAL) return;
    if (dist(p, World.STATION) > World.STATION.r + 40) return socket.emit('toast', { type: 'err', text: 'Bạn đứng quá xa bàn thí nghiệm Y-âng.' });
    const t = World.STAGES[p.stage].target;
    const ok = Math.abs(+e.lambda - t.lambda) < 1 && Math.abs(+e.a - t.a) < 0.001 && Math.abs(+e.D - t.D) < 0.001;
    if (!ok) return socket.emit('toast', { type: 'err', text: 'Thông số chưa đúng với yêu cầu nhiệm vụ.' });
    p.observed = true; sendState();
    socket.emit('toast', { type: 'ok', text: 'Đã ghi nhận! Hãy quay lại gặp ' + stageNpc(p).name + '.' });
  });

  on('quest:ask', () => {
    if (!p || p.stage >= TOTAL || !p.observed) return;
    if (dist(p, stageNpc(p)) > 100) return socket.emit('toast', { type: 'err', text: 'Bạn chưa tới chỗ ' + stageNpc(p).name + '.' });
    p.asking = true;
    const q = QUESTIONS[p.stage];
    socket.emit('quest:question', { stage: p.stage, title: World.STAGES[p.stage].title, q: q.q, options: q.options });
  });

  on('quest:answer', choice => {
    if (!p || !p.asking) return;
    const q = QUESTIONS[p.stage];
    const idx = Number(choice);
    if (!q || !Number.isInteger(idx) || idx < 0 || idx >= q.options.length) return;
    if (idx === q.answer) {
      const points = Math.max(25, 100 - 25 * p.wrong);
      p.score += points; p.stage++; p.accepted = false; p.observed = false; p.asking = false; p.wrong = 0;
      checkBadges(); persist(p);
      socket.emit('quest:result', { correct: true, points, explanation: q.explain, ...questState(p) });
      broadcastRoster();
    } else {
      p.wrong++;
      socket.emit('quest:result', { correct: false, choice: idx, hint: q.hint, ...questState(p) });
    }
  });
  on('quest:cancel', () => { if (p) p.asking = false; });

  /* ----- Thử thách nâng cao (cấp 2: màu sắc, cấp 3: chỉnh a và D) ----- */
  on('adv:submit', e => {
    if (!p || !e) return;
    if (p.stage < TOTAL) return socket.emit('toast', { type: 'err', text: 'Hãy hoàn thành 5 nhiệm vụ cơ bản trước.' });
    if (p.adv >= PUZ.length) return;
    if (dist(p, World.STATION) > World.STATION.r + 40) return socket.emit('toast', { type: 'err', text: 'Bạn đứng quá xa bàn thí nghiệm Y-âng.' });
    if (!numIn(e.lambda, 380, 760) || !numIn(e.a, 0.2, 2) || !numIn(e.D, 0.5, 3)) return;
    const pz = PUZ[p.adv], res = World.checkPuzzle(pz, { lambda: +e.lambda, a: +e.a, D: +e.D });
    if (!res.ok) {
      socket.emit('toast', { type: 'err', text: 'Chưa đạt: ' + res.checks.filter(c => !c.ok).map(c => c.label).join(' · ') });
      return;
    }
    const points = pz.level === 2 ? 120 : 180;
    p.score += points; p.adv++; checkBadges(); persist(p);
    sendState(); broadcastRoster();
    socket.emit('reward', { points, text: 'Thử thách "' + pz.title + '" hoàn thành!' });
  });

  /* ----- Đấu trí Giao thoa: 5 câu, mỗi câu 15 giây, đúng càng nhanh càng nhiều điểm ----- */
  const sendDuelQ = () => {
    const d = p.duel, q = d.qs[d.i]; d.t0 = Date.now(); d.open = true;
    socket.emit('duel:q', { n: d.i + 1, total: d.qs.length, q: q.q, options: q.options, limit: DUEL_LIMIT / 1000, npc: d.npc });
  };
  on('duel:start', npcId => {
    if (!p || p.duel) return;
    const npc = World.npcById(String(npcId));
    if (!npc || dist(p, npc) > 100) return socket.emit('toast', { type: 'err', text: 'Hãy đứng gần NPC để thách đấu.' });
    const wait = p.duelCd - Date.now();
    if (wait > 0) return socket.emit('toast', { type: 'err', text: 'Nghỉ một chút nhé! Còn ' + Math.ceil(wait / 1000) + ' giây nữa mới đấu tiếp.' });
    const qs = shuffle(DUEL_BANK.slice()).slice(0, DUEL_N).map(b => {
      const opts = shuffle(b.o.map((t, i) => ({ t, ok: i === b.a })));
      return { q: b.q, options: opts.map(o => o.t), ans: opts.findIndex(o => o.ok) };
    });
    p.duel = { qs, i: 0, correct: 0, pts: 0, times: [], npc: npc.name, open: false, t0: 0 };
    sendDuelQ();
  });
  on('duel:answer', choice => {
    if (!p || !p.duel || !p.duel.open) return;
    const d = p.duel, q = d.qs[d.i], idx = Number(choice), elapsed = Date.now() - d.t0;
    d.open = false;
    const correct = Number.isInteger(idx) && idx === q.ans && elapsed <= DUEL_LIMIT + 1500;
    const pts = correct ? 10 + Math.max(0, Math.round(10 * (1 - Math.min(elapsed, DUEL_LIMIT) / DUEL_LIMIT))) : 0;
    if (correct) { d.correct++; d.pts += pts; d.times.push(elapsed); }
    socket.emit('duel:res', { correct, ans: q.ans, pts, timeout: !(Number.isInteger(idx) && idx >= 0) });
    setTimeout(() => {
      if (!p || p.duel !== d) return;
      d.i++;
      if (d.i < d.qs.length) return sendDuelQ();
      p.score += d.pts; p.duels++; p.duelCd = Date.now() + DUEL_COOLDOWN; p.duel = null;
      const avg = d.times.length ? d.times.reduce((a, b) => a + b, 0) / d.times.length / 1000 : 0;
      award('duelist'); if (d.correct === d.qs.length) award('perfect');
      if (d.correct >= 4 && avg < 5) award('sprint'); if (p.duels >= 5) award('veteran');
      persist(p);
      socket.emit('duel:end', { correct: d.correct, total: d.qs.length, points: d.pts, avg });
      sendState(); broadcastRoster();
    }, 1400);
  });
  on('duel:quit', () => { if (p) p.duel = null; });

  /* ----- Bàn thí nghiệm dùng chung: ai đứng quanh bàn cũng thấy kết quả theo thời gian thực ----- */
  on('exp', e => {
    if (!p || !e) return;
    if (dist(p, World.STATION) > World.STATION.r + 60) return;
    if (!numIn(e.lambda, 380, 760) || !numIn(e.a, 0.2, 2) || !numIn(e.D, 0.5, 3)) return;
    bench = { id: p.id, name: p.name, lambda: +e.lambda, a: +e.a, D: +e.D, white: !!e.white, t: Date.now() };
    io.emit('bench', benchPublic());
  });

  /* ----- Ngồi ghế băng (phím E) ----- */
  on('sit', seatId => {
    if (!p || p.sit || p.hold || p.heldBy || Date.now() < p.frozenUntil) return;
    const seat = World.SEATS.find(s => s.id === String(seatId));
    if (!seat || dist(p, seat) > 72) return socket.emit('toast', { type: 'err', text: 'Hãy lại gần ghế hơn.' });
    if (seatOwner.has(seat.id)) return socket.emit('toast', { type: 'err', text: 'Chỗ này có người ngồi rồi.' });
    seatOwner.set(seat.id, p.id); p.sit = seat.id;
    p.x = seat.x; p.y = seat.y; p.dir = seat.dir; p.moving = false;
    socket.emit('snap', { x: p.x, y: p.y });
    socket.emit('sit:ok', { seat: seat.id, dir: seat.dir });
  });
  on('stand', () => { if (p) standUp(p); });

  /* ----- Dắt tay (phím F): kéo bạn đi theo một đoạn ngắn, người bị kéo có thể buông (phím X) ----- */
  on('hold:start', to => {
    if (!p) return;
    const t = players.get(String(to)), now = Date.now();
    if (!t || t === p) return;
    if (now < p.holdCd) return;
    if (p.sit || t.sit || p.hold || p.heldBy || t.hold || t.heldBy || now < p.frozenUntil || now < t.frozenUntil)
      return socket.emit('toast', { type: 'err', text: 'Hiện chưa thể dắt tay bạn ấy.' });
    if (dist(p, t) > 80) return socket.emit('toast', { type: 'err', text: 'Hãy lại gần hơn để dắt tay.' });
    p.hold = t.id; t.heldBy = p.id; p.holdUntil = now + HOLD_MS; p.holdCd = now + 1500;
    t.holdSide = t.x >= p.x ? 1 : -1; t.holdTick = now; t.farT = 0; t.moving = false;     // người được dắt đứng ở phía họ đang đứng
    io.emit('hold', { a: p.id, b: t.id, on: true, until: HOLD_MS, an: p.name, bn: t.name });
  });
  on('hold:stop', () => { if (!p) return; if (p.hold) endHold(p.id, 'leader'); else if (p.heldBy) endHold(p.heldBy, 'follower'); });

  /* ----- Ôm / hôn (phím H): cần người kia đồng ý ----- */
  on('hug:req', to => {
    if (!p) return;
    const t = players.get(String(to)), now = Date.now();
    if (!t || t === p || now < p.hugCd) return;
    if (dist(p, t) > 80) return socket.emit('toast', { type: 'err', text: 'Hãy lại gần hơn để ôm.' });
    if (now < t.frozenUntil || now < p.frozenUntil) return;
    t.hugFrom = p.id; t.hugFromUntil = now + HUG_ASK_MS; p.hugCd = now + 1500;
    t.sock.emit('hug:ask', { from: p.id, name: p.name, ms: HUG_ASK_MS });
    socket.emit('toast', { type: 'ok', text: 'Đã gửi lời mời ôm cho ' + t.name + '.' });
  });
  on('hug:accept', from => {
    if (!p) return;
    const a = players.get(String(from)), now = Date.now();
    if (!a || p.hugFrom !== a.id || now > p.hugFromUntil) return socket.emit('toast', { type: 'err', text: 'Lời mời đã hết hạn.' });
    p.hugFrom = null;
    if (dist(a, p) > 100) return socket.emit('toast', { type: 'err', text: 'Hai bạn đang đứng quá xa nhau.' });
    startHug(a, p);
  });
  on('hug:decline', from => {
    if (!p) return;
    const a = players.get(String(from));
    if (!a || p.hugFrom !== a.id) return;
    p.hugFrom = null;
    a.sock.emit('toast', { type: 'err', text: p.name + ' chưa muốn ôm lúc này.' });
  });

  /* ----- Emote (phím 1-4) và chat ----- */
  on('emote', n => {
    if (!p) return;
    const e = Number(n), now = Date.now();
    if (!Number.isInteger(e) || e < 1 || e > 4 || now - p.lastEmote < 500) return;
    p.lastEmote = now;
    io.emit('emote', { id: p.id, e });
  });
  on('look', l => { if (!p) return; p.look = cleanLook(l); broadcastRoster(); });
  on('chat', t => {
    if (!p) return;
    const text = String(t || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
    const now = Date.now();
    if (!text || now - p.lastChat < 800) return;
    p.lastChat = now;
    io.emit('chat', { id: p.id, name: p.name, text });
  });

  socket.on('disconnect', () => {
    if (!p) return;
    persist(p);
    if (p.hold) endHold(p.id, 'left'); if (p.heldBy) endHold(p.heldBy, 'left');
    if (p.sit) { seatOwner.delete(p.sit); p.sit = null; }
    players.delete(socket.id);
    if (bench && bench.id === socket.id) { bench = null; io.emit('bench', null); }
    broadcastRoster();
    console.log(`[-] ${p.name} thoát (${players.size} online)`);
    p.duel = null;
  });
});

/* Snapshot vị trí ~15 lần/giây: [id, x, y, dir, moving] */
setInterval(() => {
  if (!players.size) return;
  io.volatile.emit('state', [...players.values()].map(q =>
    [q.id, Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, q.dir, q.moving ? 1 : 0, q.sit ? 1 : 0]));
}, 66);
/* ---- Dắt tay: SERVER điều khiển người được dắt đi sát cạnh người dắt (vai kề vai) rồi phát vị trí cho mọi máy.
 *      Nhờ vậy cả hai màn hình đều thấy cùng một vị trí (trước đây mỗi máy tự tính nên lệch nhau). ---- */
const HOLD_GAP = 22;                    // khoảng cách tâm hai nhân vật khi nắm tay (gần như vai kề vai)
function holdTarget(L, F) {
  const vx = L.dir === 'right' ? 1 : L.dir === 'left' ? -1 : 0, side = F.holdSide || 1, c = [];
  if (vx !== 0 && L.moving) c.push([L.x - vx * HOLD_GAP, L.y + 1]);            // đi ngang: người kia bước ngay sau, kề vai
  c.push([L.x + side * HOLD_GAP, L.y], [L.x - side * HOLD_GAP, L.y], [L.x, L.y + HOLD_GAP], [L.x, L.y - HOLD_GAP]);
  for (const q of c) if (!World.blocked(q[0], q[1])) return q;
  return null;
}
setInterval(() => {
  const now = Date.now();
  for (const L of players.values()) {
    if (!L.hold) continue;
    const F = players.get(L.hold); if (!F) continue;
    const dt = Math.min(0.1, (now - (F.holdTick || now)) / 1000); F.holdTick = now;
    const tgt = holdTarget(L, F); let moved = 0;
    if (tgt) {
      const dx = tgt[0] - F.x, dy = tgt[1] - F.y, d = Math.hypot(dx, dy);
      if (d > 0.8) {
        const step = Math.min(d, (d > 60 ? 220 : 140) * dt);                   // nhanh hơn người dắt một chút để luôn đuổi kịp
        const nx = F.x + dx / d * step, ny = F.y + dy / d * step;
        let mx = F.x, my = F.y;
        if (!World.blocked(nx, F.y)) mx = nx;
        if (!World.blocked(mx, ny)) my = ny;
        moved = Math.hypot(mx - F.x, my - F.y); F.x = mx; F.y = my;
      }
    }
    F.farT = dist(F, L) > 110 ? (F.farT || 0) + dt : 0;                       // kẹt vật cản quá lâu thì tự buông
    if (F.farT > 1.5) { endHold(L.id, 'range'); continue; }
    F.dir = L.dir; F.moving = moved > 0.3; F.lastMove = now;                   // cùng hướng nhìn với người dắt
  }
}, 33);

/* Dắt tay tự kết thúc sau 12 giây hoặc khi hai người cách nhau quá xa; lời mời ôm quá hạn thì xoá */
setInterval(() => {
  const now = Date.now();
  for (const q of players.values()) {
    if (q.hold) { const f = players.get(q.hold); if (!f || now > q.holdUntil || dist(q, f) > HOLD_RANGE) endHold(q.id, !f ? 'left' : now > q.holdUntil ? 'timeout' : 'range'); }
    if (q.hugFrom && now > q.hugFromUntil) q.hugFrom = null;
  }
}, 400);
/* Bàn thí nghiệm bỏ trống 25 giây thì trả về trạng thái nghỉ */
setInterval(() => { if (bench && Date.now() - bench.t > 25000) { bench = null; io.emit('bench', null); } }, 1000);

server.listen(PORT, () => console.log(`Làng Y-âng đang chạy tại http://localhost:${PORT}`));

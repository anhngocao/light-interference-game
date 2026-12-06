'use strict';
/* Server chung duy nhất cho mọi người chơi.
 * - Đồng bộ: vị trí, ngoại hình, chat, emote, bàn thí nghiệm dùng chung, bảng xếp hạng
 * - Server là "nguồn sự thật": đáp án, chấm thử thách, chấm giờ Đấu trí đều ở server
 */
const path = require('path');
const http = require('http');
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

const dist = (p, o) => Math.hypot(p.x - o.x, p.y - o.y);
const publicPlayer = p => ({ id: p.id, name: p.name, look: p.look, x: p.x, y: p.y, dir: p.dir, score: p.score, stage: p.stage, badges: p.badges.size });
const questState = p => ({ stage: p.stage, accepted: p.accepted, observed: p.observed, finished: p.stage >= TOTAL,
  score: p.score, adv: p.adv, advTotal: PUZ.length, badges: [...p.badges] });
const benchPublic = () => bench ? { id: bench.id, name: bench.name, lambda: bench.lambda, a: bench.a, D: bench.D, white: bench.white } : null;
const stageNpc = p => World.npcById(World.STAGES[p.stage].npc);
const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

function persist(p) {
  saved.set(p.name.toLowerCase(), { name: p.name, score: p.score, stage: p.stage, accepted: p.accepted, adv: p.adv, badges: [...p.badges], duels: p.duels });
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
    const prev = saved.get(name.toLowerCase()) || { score: 0, stage: 0, accepted: false, adv: 0, badges: [], duels: 0 };
    p = {
      id: socket.id, name, look: cleanLook(data && data.look),
      x: World.SPAWN.x + (Math.random() - 0.5) * 60, y: World.SPAWN.y + (Math.random() - 0.5) * 30,
      dir: 'down', moving: false, lastMove: Date.now(), lastChat: 0, lastEmote: 0,
      score: prev.score, stage: prev.stage, accepted: prev.accepted, adv: prev.adv || 0,
      badges: new Set(prev.badges || []), duels: prev.duels || 0,
      observed: false, asking: false, wrong: 0, duel: null, duelCd: 0
    };
    if (World.blocked(p.x, p.y)) { p.x = World.SPAWN.x; p.y = World.SPAWN.y; }
    players.set(socket.id, p);
    persist(p);
    socket.emit('joined', { me: publicPlayer(p), quest: questState(p), roster: roster(), bench: benchPublic() });
    broadcastRoster();
    console.log(`[+] ${name} vào làng (${players.size} online)`);
  });

  on('move', m => {
    if (!p || !m) return;
    const x = +m.x, y = +m.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const now = Date.now();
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
    [q.id, Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, q.dir, q.moving ? 1 : 0]));
}, 66);
/* Bàn thí nghiệm bỏ trống 25 giây thì trả về trạng thái nghỉ */
setInterval(() => { if (bench && Date.now() - bench.t > 25000) { bench = null; io.emit('bench', null); } }, 1000);

server.listen(PORT, () => console.log(`Làng Y-âng đang chạy tại http://localhost:${PORT}`));

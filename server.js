'use strict';
/* Server chung duy nhất: mọi người chơi vào cùng một thế giới.
 * - Đồng bộ vị trí / hướng / tên / số người online / bảng xếp hạng
 * - Server là "nguồn sự thật" cho nhiệm vụ: đáp án nằm ở server, không gửi xuống client.
 */
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const World = require('./shared/world');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use('/shared', express.static(path.join(__dirname, 'shared')));
app.use(express.static(path.join(__dirname, 'public')));

/* ---------- Ngân hàng câu hỏi (đáp án chỉ ở server) ---------- */
const QUESTIONS = [
  {
    q: 'Trong thí nghiệm bạn vừa ghi nhận (λ = 0,6 µm; a = 1 mm; D = 2 m), khoảng vân i bằng bao nhiêu?',
    options: ['0,3 mm', '0,6 mm', '1,2 mm', '2,4 mm'],
    answer: 2,
    hint: 'Dùng công thức i = λD/a và đổi đơn vị về mét.',
    explain: 'i = λD/a = (0,6·10⁻⁶ × 2) / 10⁻³ = 1,2·10⁻³ m = 1,2 mm.'
  },
  {
    q: 'Với i = 1,5 mm (λ = 500 nm; a = 0,5 mm; D = 1,5 m), vân sáng bậc 3 cách vân sáng trung tâm một đoạn:',
    options: ['3,0 mm', '3,75 mm', '4,5 mm', '6,0 mm'],
    answer: 2,
    hint: 'Vị trí vân sáng: x = k·i.',
    explain: 'x_s = k·i = 3 × 1,5 = 4,5 mm. (3,75 mm là vị trí vân tối thứ 3: x = (2 + ½)·i.)'
  },
  {
    q: 'Tại điểm M trên màn có vân tối khi hiệu đường đi d₂ − d₁ của hai sóng kết hợp thỏa mãn:',
    options: ['d₂ − d₁ = kλ', 'd₂ − d₁ = (k + ½)λ', 'd₂ − d₁ = kλ/2', 'd₂ − d₁ = (2k + 1)λ'],
    answer: 1,
    hint: 'Vân tối: hai sóng gặp nhau ngược pha.',
    explain: 'Hai sóng ngược pha khi hiệu đường đi bằng số bán nguyên lần bước sóng: d₂ − d₁ = (k + ½)λ. Vân sáng ứng với d₂ − d₁ = kλ.'
  },
  {
    q: 'Giữ nguyên λ và D, nếu tăng khoảng cách giữa hai khe a lên gấp đôi thì khoảng vân i sẽ:',
    options: ['giảm đi một nửa', 'tăng gấp đôi', 'không đổi', 'tăng gấp bốn'],
    answer: 0,
    hint: 'i tỉ lệ nghịch với a.',
    explain: 'i = λD/a nên i tỉ lệ nghịch với a. a tăng 2 lần thì i giảm 2 lần.'
  },
  {
    q: 'Chiếu ánh sáng trắng vào hai khe Y-âng, hình ảnh quan sát được trên màn là:',
    options: [
      'Tất cả các vân đều màu trắng, xen kẽ các vân tối',
      'Vân trung tâm màu đỏ, hai bên là các dải màu, màu tím ở xa vân trung tâm hơn màu đỏ',
      'Không quan sát được giao thoa vì ánh sáng trắng không kết hợp',
      'Vân trung tâm màu trắng, hai bên là các dải màu như cầu vồng, màu tím gần vân trung tâm hơn màu đỏ'
    ],
    answer: 3,
    hint: 'Ánh sáng trắng gồm nhiều màu; i phụ thuộc λ.',
    explain: 'Vân sáng trung tâm của mọi màu trùng nhau nên có màu trắng. Do λ_tím < λ_đỏ nên i_tím < i_đỏ: vạch tím nằm gần vân trung tâm hơn, vạch đỏ nằm xa hơn.'
  }
];

/* ---------- Trạng thái người chơi ---------- */
const COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ff6fb5'];
const DIRS = ['up', 'down', 'left', 'right'];
const MAX_SPEED = 150;            // px/giây (client chạy 110) – chừa dung sai mạng
const players = new Map();        // socket.id -> player
const saved = new Map();          // tên(lowercase) -> tiến độ (giữ khi F5 / reconnect, mất khi tắt server)
const TOTAL = World.STAGES.length;

const publicPlayer = p => ({ id: p.id, name: p.name, color: p.color, x: p.x, y: p.y, dir: p.dir, score: p.score, stage: p.stage });
const questState = p => ({ stage: p.stage, started: p.started, observed: p.observed, finished: p.stage >= TOTAL, score: p.score });
const dist = (p, o) => Math.hypot(p.x - o.x, p.y - o.y);

function roster() {
  const list = [...players.values()];
  const board = list.slice()
    .sort((a, b) => b.score - a.score || b.stage - a.stage || a.name.localeCompare(b.name))
    .slice(0, 10).map(p => ({ id: p.id, name: p.name, score: p.score, stage: p.stage }));
  return { online: list.length, players: list.map(publicPlayer), board };
}
const broadcastRoster = () => io.emit('roster', roster());
const persist = p => saved.set(p.name.toLowerCase(), { score: p.score, stage: p.stage, started: p.started });

function cleanName(raw) {
  const n = String(raw || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14);
  return n || 'HS' + Math.floor(1000 + Math.random() * 9000);
}

io.on('connection', socket => {
  let p = null;

  socket.on('join', data => {
    if (p) return;
    const name = cleanName(data && data.name);
    if ([...players.values()].some(o => o.name.toLowerCase() === name.toLowerCase())) {
      socket.emit('join:error', 'Tên "' + name + '" đang có người dùng. Hãy chọn tên khác.');
      return;
    }
    const prev = saved.get(name.toLowerCase()) || { score: 0, stage: 0, started: false };
    p = {
      id: socket.id, name, color: COLORS[Math.floor(Math.random() * COLORS.length)],
      x: World.SPAWN.x + (Math.random() - 0.5) * 40, y: World.SPAWN.y + (Math.random() - 0.5) * 20,
      dir: 'down', moving: false, lastMove: Date.now(),
      score: prev.score, stage: prev.stage, started: prev.started,
      observed: false, asking: false, wrong: 0
    };
    if (World.blocked(p.x, p.y)) { p.x = World.SPAWN.x; p.y = World.SPAWN.y; }
    players.set(socket.id, p);
    socket.emit('joined', { me: publicPlayer(p), quest: questState(p), roster: roster() });
    broadcastRoster();
    console.log(`[+] ${name} vào game (${players.size} online)`);
  });

  socket.on('move', m => {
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

  /* ----- Nhiệm vụ ----- */
  socket.on('quest:start', () => {
    if (!p || dist(p, World.NPC) > 90) return;
    p.started = true; persist(p);
    socket.emit('quest:state', questState(p));
  });

  socket.on('quest:observe', e => {
    if (!p || !e) return;
    if (!p.started) return socket.emit('toast', { type: 'err', text: 'Hãy gặp GS. Young để nhận nhiệm vụ trước.' });
    if (p.stage >= TOTAL) return;
    if (dist(p, World.STATION) > World.STATION.r + 40) return socket.emit('toast', { type: 'err', text: 'Bạn đứng quá xa Trạm khe Y-âng.' });
    const t = World.STAGES[p.stage].target;
    const ok = Math.abs(+e.lambda - t.lambda) < 1 && Math.abs(+e.a - t.a) < 0.001 && Math.abs(+e.D - t.D) < 0.001;
    if (!ok) return socket.emit('toast', { type: 'err', text: 'Thông số chưa đúng với yêu cầu nhiệm vụ.' });
    p.observed = true;
    socket.emit('quest:state', questState(p));
    socket.emit('toast', { type: 'ok', text: 'Đã ghi nhận! Hãy đến địa điểm được đánh dấu.' });
  });

  socket.on('quest:arrive', () => {
    if (!p || p.stage >= TOTAL || !p.observed) return;
    if (dist(p, World.STAGES[p.stage].dest) > 72) return socket.emit('toast', { type: 'err', text: 'Bạn chưa tới đúng địa điểm.' });
    p.asking = true;
    const q = QUESTIONS[p.stage];
    socket.emit('quest:question', { stage: p.stage, title: World.STAGES[p.stage].title, q: q.q, options: q.options });
  });

  socket.on('quest:answer', choice => {
    if (!p || !p.asking) return;
    const q = QUESTIONS[p.stage];
    const idx = Number(choice);
    if (!q || !Number.isInteger(idx) || idx < 0 || idx >= q.options.length) return;
    if (idx === q.answer) {
      const points = Math.max(25, 100 - 25 * p.wrong);
      p.score += points; p.stage++; p.observed = false; p.asking = false; p.wrong = 0;
      persist(p);
      socket.emit('quest:result', { correct: true, points, explanation: q.explain, ...questState(p) });
      broadcastRoster();
    } else {
      p.wrong++;
      socket.emit('quest:result', { correct: false, choice: idx, hint: q.hint, ...questState(p) });
    }
  });

  socket.on('quest:cancel', () => { if (p) p.asking = false; });

  socket.on('disconnect', () => {
    if (!p) return;
    persist(p);
    players.delete(socket.id);
    broadcastRoster();
    console.log(`[-] ${p.name} thoát (${players.size} online)`);
  });
});

/* Snapshot vị trí ~15 lần/giây: [id, x, y, dir, moving] */
setInterval(() => {
  if (!players.size) return;
  io.volatile.emit('state', [...players.values()].map(p =>
    [p.id, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, p.dir, p.moving ? 1 : 0]));
}, 66);

server.listen(PORT, () => {
  console.log(`Game giao thoa ánh sáng đang chạy tại http://localhost:${PORT}`);
});

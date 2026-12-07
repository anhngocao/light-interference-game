/* Thế giới dùng CHUNG cho server (require) và client (<script>). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.World = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TILE = 32, W = 64, H = 48;
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill('g'));
  let seed = 20261205;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  const many = (c, list) => list.forEach(([x, y]) => set(x, y, c));
  /* Phòng: tường (wall) + sàn (floor); winRow = hàng tường đặt cửa sổ */
  const room = (x0, y0, x1, y1, wall, floor, winRow) => {
    rect(x0, y0, x1, y1, wall); rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floor);
    if (winRow != null) for (let x = x0 + 2; x < x1 - 1; x += 3) set(x, winRow, 'k');
  };
  const door = (x, y) => { set(x, y, 'd'); set(x + 1, y, 'd'); };

  /* ---- Đường đi ---- */
  rect(2, 22, 61, 23, 'p');          // đường chính ngang
  rect(31, 14, 32, 44, 'p');         // đường chính dọc
  rect(9, 12, 10, 21, 'p'); rect(51, 13, 52, 21, 'p');
  rect(10, 24, 11, 27, 'p'); rect(49, 24, 50, 27, 'p');
  rect(22, 24, 23, 27, 'p'); rect(38, 24, 39, 27, 'p');

  /* ---- Ruộng màu (tây) + ruộng lúa (đông) + ao ---- */
  rect(2, 14, 18, 21, 'e'); rect(3, 15, 17, 20, 'a'); rect(11, 15, 17, 20, 'A'); rect(9, 15, 10, 20, 'p');
  many('p', [[9, 14], [10, 14], [9, 21], [10, 21]]);
  rect(45, 14, 60, 21, 'e'); rect(46, 15, 59, 20, 'P'); rect(51, 15, 52, 20, 'p');
  many('p', [[51, 14], [52, 14], [51, 21], [52, 21]]);
  rect(38, 16, 41, 18, 'W');                                // Ao Làng thu nhỏ (4x3 ô), lội qua được
  many('N', [[38, 15], [39, 15], [38, 19], [39, 19], [43, 16], [44, 16]]);   // ghế băng gỗ ven hồ
  rect(41, 19, 42, 27, 'u'); rect(41, 26, 60, 27, 'u');   // suối nông: lội qua được, cắt đường chính
  rect(27, 21, 36, 25, 'c');         // quảng trường
  set(29, 24, 'O');                  // giếng làng
  many('H', [[20, 16], [21, 16], [20, 17]]);

  /* ---- Nhà ---- */
  room(5, 3, 16, 11, 'h', 'o', 3); door(9, 11);           // nhà Bác Nông
  many('B', [[6, 4], [7, 4]]); many('Z', [[13, 4], [14, 4], [15, 4]]);
  many('T', [[13, 8], [14, 8]]); many('X', [[15, 9], [15, 10]]); rect(8, 6, 11, 8, 'v');

  room(22, 2, 41, 13, 'w', 'y', null); door(31, 13);      // Nhà thí nghiệm Y-âng
  many('b', [[24, 3], [25, 3], [26, 3], [36, 3], [37, 3], [38, 3]]); many('Z', [[23, 5], [23, 6]]);
  set(25, 8, 'L'); rect(31, 5, 31, 11, 'S'); rect(39, 5, 39, 11, 'M');

  room(46, 3, 57, 12, 'r', 'q', null); door(51, 12);      // lò rèn
  many('U', [[48, 4], [49, 4]]); set(52, 6, 'V');
  many('X', [[55, 4], [56, 4], [56, 5]]); many('T', [[55, 9], [56, 9]]);

  room(5, 28, 16, 38, 'h', 'q', 38); door(10, 28);        // kho
  many('Z', [[6, 30], [6, 31], [6, 32], [15, 30], [15, 31], [15, 32]]);
  many('X', [[8, 35], [9, 35], [8, 36], [13, 35], [14, 35], [14, 36], [6, 36], [6, 37], [15, 37]]);

  room(44, 28, 55, 38, 'h', 'o', 38); door(49, 28);       // quán Bà Lan
  many('T', [[46, 31], [47, 31], [48, 31]]); many('X', [[53, 30], [53, 31]]);
  many('B', [[53, 36], [54, 36]]); many('Z', [[45, 30], [45, 31]]); rect(48, 33, 51, 35, 'v');

  room(24, 35, 37, 44, 'h', 'o', 44); door(31, 35);       // nhà Trưởng làng
  rect(28, 38, 33, 41, 'v'); many('T', [[26, 37], [27, 37]]); many('Z', [[35, 37], [36, 37]]);
  many('B', [[26, 42], [27, 42]]); many('X', [[36, 42], [36, 43]]);

  room(19, 28, 26, 33, 'h', 'o', 33); door(22, 28);       // nhà chú Tư
  many('B', [[20, 29], [21, 29]]); many('T', [[24, 31], [25, 31]]);
  room(36, 28, 42, 33, 'h', 'o', 33); door(38, 28);       // nhà bé Mai
  many('T', [[40, 29], [41, 29]]); many('B', [[37, 32], [38, 32]]);

  /* ---- Cây cối: chỉ đặt trên cỏ, cách xa đường/nhà 1 ô ---- */
  const okN = (x, y) => ['g', 't', 's'].includes(g[y][x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== 'g') continue;
    const d = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (d <= 1) { g[y][x] = 't'; continue; }
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!okN(x + dx, y + dy)) { ok = false; break; }
    const r = rand(), r2 = rand();
    if (ok && r < (d < 8 ? 0.3 : 0.035)) g[y][x] = r2 < 0.8 ? 't' : 's';
  }

  /* ---- Va chạm ---- */
  const SOLID = new Set(['w', 'h', 'k', 'r', 't', 's', 'b', 'B', 'T', 'X', 'Z', 'V', 'U', 'H', 'O', 'e', 'L', 'S', 'M', 'N']);
  const px = t => (t + 0.5) * TILE;

  /* ---- NPC cố định ---- */
  const NPCS = [
    { id: 'young', name: 'Thầy Young', role: 'Nhà khoa học', tx: 28, ty: 4,
      look: { hair: 1, hairColor: 4, hat: 0, hatColor: 0, glass: 1, top: 3, topColor: 5, print: '', pants: 1, pantsColor: 3, shoes: 1, acc: 0, skin: 0 },
      idle: ['Chào em! Hãy đứng gần bàn thí nghiệm giữa phòng rồi nhấn E để chỉnh λ, a, D.',
        'Nhớ nhé: i = λD/a, vân sáng x = k·i, vân tối x = (k + ½)·i.',
        'Mỗi nhiệm vụ do dân làng giao. Em hãy lần lượt gặp họ, làm thí nghiệm ở đây rồi quay lại trả lời.'] },
    { id: 'farmer', name: 'Bác Nông', role: 'Nông dân', tx: 10, ty: 6,
      look: { hair: 1, hairColor: 1, hat: 3, hatColor: 0, glass: 0, top: 1, topColor: 3, print: '', pants: 1, pantsColor: 2, shoes: 1, acc: 0, skin: 2 },
      intro: ['Chào cháu! Hôm qua bác thấy váng dầu trên mặt ruộng lóng lánh đủ màu cầu vồng.',
        'Thầy Young bảo đó là giao thoa ánh sáng. Cháu sang Nhà thí nghiệm của thầy làm lại thí nghiệm Y-âng nhé.'],
      ready: ['Cháu làm xong rồi à? Vậy trả lời giúp bác câu này nhé!'],
      idle: ['Nhờ cháu mà bác hiểu vì sao váng dầu có màu rồi. Cảm ơn nhé!'] },
    { id: 'smith', name: 'Bác Thợ Rèn', role: 'Thợ rèn', tx: 50, ty: 7,
      look: { hair: 2, hairColor: 0, hat: 0, hatColor: 0, glass: 0, top: 1, topColor: 1, print: '', pants: 1, pantsColor: 3, shoes: 1, acc: 0, skin: 3 },
      intro: ['Thanh thép bác vừa nung chuyển từ vàng sang tím rồi xanh. Lớp oxit mỏng làm ánh sáng giao thoa đấy.',
        'Cháu qua Nhà thí nghiệm, xem vị trí các vân sáng thay đổi thế nào rồi về báo bác.'],
      ready: ['Xong rồi hả? Thử sức với câu hỏi của bác đi!'],
      idle: ['Lửa lò nóng, nhưng kiến thức nguội thì mới nguy. Học tiếp đi cháu!'] },
    { id: 'keeper', name: 'Cô Thủ Kho', role: 'Thủ kho', tx: 10, ty: 32,
      look: { hair: 3, hairColor: 1, hat: 0, hatColor: 0, glass: 1, top: 2, topColor: 4, print: '', pants: 1, pantsColor: 1, shoes: 2, acc: 1, skin: 1 },
      intro: ['Trong kho có mấy chiếc đĩa CD cũ, xoay nghiêng là thấy cầu vồng.',
        'Cô muốn biết vân tối xuất hiện ở đâu. Cháu qua Nhà thí nghiệm làm thử giúp cô nhé.'],
      ready: ['Cháu ghi nhận rồi nhỉ. Cô hỏi nhé!'],
      idle: ['Kho này cô giữ cẩn thận lắm, còn kiến thức thì cháu cứ lấy tự nhiên.'] },
    { id: 'baker', name: 'Bà Lan', role: 'Chủ quán trà', tx: 50, ty: 33,
      look: { hair: 3, hairColor: 4, hat: 0, hatColor: 0, glass: 1, top: 1, topColor: 6, print: '', pants: 1, pantsColor: 5, shoes: 1, acc: 0, skin: 1 },
      intro: ['Bà thổi bong bóng xà phòng cho cháu bà, thấy màu xanh đỏ chạy loang loáng.',
        'Cháu sang Nhà thí nghiệm xem khoảng cách hai khe ảnh hưởng thế nào đến vân nhé.'],
      ready: ['Về rồi đấy à? Bà có câu hỏi cho cháu đây.'],
      idle: ['Mời cháu chén trà, nghỉ chút rồi đi tiếp nhé.'] },
    { id: 'chief', name: 'Trưởng làng', role: 'Trưởng làng', tx: 30, ty: 39,
      look: { hair: 1, hairColor: 4, hat: 0, hatColor: 0, glass: 0, top: 2, topColor: 2, print: '', pants: 1, pantsColor: 2, shoes: 1, acc: 0, skin: 1 },
      intro: ['Cháu đã đi qua nhiều nhà rồi. Còn một điều cuối cùng: ánh sáng trắng.',
        'Ta muốn biết vì sao cầu vồng hiện trên màn. Hãy làm thí nghiệm lần cuối rồi quay lại gặp ta.'],
      ready: ['Cháu đã sẵn sàng cho thử thách cuối cùng chưa?'],
      idle: ['Cả làng biết ơn cháu. Ai cũng hiểu giao thoa ánh sáng hơn nhờ cháu.'] },
    { id: 'villA', name: 'Chú Tư', role: 'Dân làng', tx: 23, ty: 31,
      look: { hair: 2, hairColor: 3, hat: 2, hatColor: 2, glass: 0, top: 0, topColor: 2, print: '12', pants: 0, pantsColor: 1, shoes: 3, acc: 2, skin: 0 },
      idle: ['Chú nghe nói vân sáng là chỗ hai sóng cộng hưởng, vân tối là chỗ chúng triệt tiêu.',
        'Khoảng vân càng lớn thì mắt thường càng dễ nhìn thấy.'] },
    { id: 'villB', name: 'Bé Mai', role: 'Dân làng', tx: 39, ty: 31,
      look: { hair: 3, hairColor: 3, hat: 0, hatColor: 0, glass: 0, top: 1, topColor: 6, print: '', pants: 0, pantsColor: 3, shoes: 2, acc: 0, skin: 1 },
      idle: ['Cô giáo bảo ánh sáng đỏ có bước sóng dài hơn ánh sáng tím!', 'Nên vân đỏ nằm xa vân trung tâm hơn vân tím đó.'] }
  ];
  NPCS.forEach(n => { n.x = px(n.tx); n.y = px(n.ty); });
  const npcSet = new Set(NPCS.map(n => n.tx + ',' + n.ty));
  const npcById = id => NPCS.find(n => n.id === id);

  const tileAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H) ? 'w' : g[ty][tx];
  const isSolid = (tx, ty) => SOLID.has(tileAt(tx, ty)) || npcSet.has(tx + ',' + ty);
  /* Hitbox người chơi: (x,y) = điểm giữa thân; chân ở y+8 */
  function blocked(x, y) {
    const pts = [[x - 8, y - 2], [x + 8, y - 2], [x - 8, y + 8], [x + 8, y + 8]];
    for (const [qx, qy] of pts) if (isSolid(Math.floor(qx / TILE), Math.floor(qy / TILE))) return true;
    return false;
  }

  /* Mỗi chặng: gặp NPC nhận việc -> làm thí nghiệm ở Nhà thí nghiệm -> quay lại NPC trả lời */
  const STAGES = [
    { npc: 'farmer', title: 'Khoảng vân', target: { lambda: 600, a: 1.0, D: 2.0 } },
    { npc: 'smith', title: 'Vị trí vân sáng', target: { lambda: 500, a: 0.5, D: 1.5 } },
    { npc: 'keeper', title: 'Điều kiện vân tối', target: { lambda: 700, a: 2.0, D: 2.0 } },
    { npc: 'baker', title: 'Ảnh hưởng của khoảng cách hai khe', target: { lambda: 450, a: 0.8, D: 1.6 } },
    { npc: 'chief', title: 'Giao thoa ánh sáng trắng', target: { lambda: 550, a: 1.1, D: 2.2 } }
  ];

  const PLACES = [
    ['NHÀ THÍ NGHIỆM Y-ÂNG', 31.5, 1.2], ['NHÀ BÁC NÔNG', 10.5, 2.2], ['LÒ RÈN', 51.5, 2.2], ['KHO LÀNG', 10.5, 27.2],
    ['QUÁN BÀ LAN', 49.5, 27.2], ['NHÀ TRƯỞNG LÀNG', 31.5, 34.2], ['RUỘNG MÀU', 10, 13.2], ['RUỘNG LÚA', 53, 13.2],
    ['AO LÀNG', 40, 14.2], ['QUẢNG TRƯỜNG', 31.5, 20.5]
  ];
  /* Số lựa chọn cho từng tuỳ chọn ngoại hình (server kiểm tra, client dựng giao diện) */
  const LIMITS = { hair: 4, hairColor: 6, hat: 4, hatColor: 6, glass: 3, top: 3, topColor: 8, pants: 2, pantsColor: 6, shoes: 4, acc: 3, skin: 4 };
  const DEFAULT_LOOK = { hair: 0, hairColor: 0, hat: 1, hatColor: 0, glass: 1, top: 0, topColor: 0, print: '78', pants: 0, pantsColor: 0, shoes: 0, acc: 0, skin: 0 };

  /* ---- Ghế băng: mỗi ghế 2 chỗ ngồi. dir = hướng nhìn của người ngồi (ra phía ao) ---- */
  const BENCHES = [
    { id: 0, tiles: [[38, 15], [39, 15]], dir: 'down' },   // phía bắc ao, nhìn xuống ao
    { id: 1, tiles: [[38, 19], [39, 19]], dir: 'up' },     // phía nam ao, nhìn lên ao
    { id: 2, tiles: [[43, 16], [44, 16]], dir: 'down' }    // phía đông ao
  ];
  const SEATS = [];
  BENCHES.forEach(b => b.tiles.forEach((t, i) => {
    const x = (t[0] + 0.5) * TILE, y = (t[1] + 0.5) * TILE, dy = b.dir === 'down' ? 1 : b.dir === 'up' ? -1 : 0;
    SEATS.push({ id: 'b' + b.id + 's' + i, bench: b.id, x, y, dir: b.dir, exitX: x, exitY: y + dy * TILE });
  }));
  const benchFacing = (tx, ty) => { const b = BENCHES.find(q => q.tiles.some(t => t[0] === tx && t[1] === ty)); return b ? b.dir : 'down'; };

  /* ---- Đèn lồng ven đường (không chặn đường đi) ---- */
  const LANTERNS = [[8, 12], [11, 12], [30, 15], [33, 15], [50, 13], [53, 13], [4, 24], [14, 24], [19, 24], [25, 24], [37, 24], [44, 24],
    [55, 24], [59, 24], [21, 21], [25, 21], [40, 21], [44, 21], [30, 30], [33, 30], [30, 34], [33, 34], [9, 27], [12, 27], [47, 25],
    [52, 25], [21, 27], [24, 27], [37, 27], [40, 27], [37, 17], [43, 19]].map(([tx, ty]) => ({ tx, ty, x: (tx + 0.5) * TILE, y: (ty + 1) * TILE - 2 }));

  /* ---- Thú vật quanh làng (client mô phỏng, chỉ để trang trí) ---- */
  const FAUNA = {
    pond: { x0: 38 * TILE + 12, y0: 16 * TILE + 12, x1: 42 * TILE - 12, y1: 19 * TILE - 12 },
    lilies: [[1240, 540], [1298, 574], [1322, 534]],
    ducks: [{ body: '#ffffff', shade: '#d6deec', s: 1 }, { body: '#ffffff', shade: '#d6deec', s: 1 }, { body: '#ffd84a', shade: '#e0a82e', s: 0.8 }],
    rabbits: [{ x0: 17, y0: 35, x1: 22, y1: 43, n: 2 }, { x0: 46, y0: 40, x1: 60, y1: 45, n: 2 }],
    chicks: [{ x0: 24, y0: 26, x1: 30, y1: 27, n: 2 }, { x0: 33, y0: 26, x1: 37, y1: 27, n: 2 }],
    frogs: [{ x0: 43, y0: 20, x1: 44, y1: 25, n: 1 }, { x0: 39, y0: 20, x1: 40, y1: 24, n: 1 }]
  };
  /* Ngày – đêm: 1 ngày làng = DAY_MINUTES phút thật, bắt đầu lúc START_HOUR (server là đồng hồ chung) */
  const CLOCK = { DAY_MINUTES: 12, START_HOUR: 9 };

  /* ---- Thử thách nâng cao: cấp 2 (màu sắc) và cấp 3 (chỉnh a, D) ---- */
  const COLORS = { red: [620, 700, 'đỏ'], green: [495, 570, 'lục'], blue: [450, 495, 'lam'] };
  const PUZZLES = [
    { level: 2, title: 'Sắc đỏ', text: 'Chọn ánh sáng ĐỎ để khoảng vân đạt đúng 1,30 mm (a và D đã cố định).', color: 'red', i: { target: 1.3, tol: 0.01 }, a: { fixed: 1.0 }, D: { fixed: 2.0 } },
    { level: 2, title: 'Sắc lục', text: 'Chọn ánh sáng LỤC để khoảng vân đạt đúng 1,00 mm (a và D đã cố định).', color: 'green', i: { target: 1.0, tol: 0.01 }, a: { fixed: 0.8 }, D: { fixed: 1.6 } },
    { level: 2, title: 'Sắc lam', text: 'Chọn ánh sáng LAM để khoảng vân đạt đúng 0,94 mm (a và D đã cố định).', color: 'blue', i: { target: 0.94, tol: 0.01 }, a: { fixed: 0.5 }, D: { fixed: 1.0 } },
    { level: 3, title: 'Co giãn khe', text: 'Giữ λ = 600 nm. Chỉnh a và D để i = 1,50 mm, với D không quá 2,0 m.', i: { target: 1.5, tol: 0.01 }, lambda: { fixed: 600 }, D: { max: 2.0 } },
    { level: 3, title: 'Khe rộng', text: 'Giữ λ = 500 nm. Chỉnh a và D để i = 0,80 mm, với a không nhỏ hơn 0,5 mm.', i: { target: 0.8, tol: 0.01 }, lambda: { fixed: 500 }, a: { min: 0.5 } },
    { level: 3, title: 'Tổng hợp', text: 'Dùng ánh sáng LAM, a từ 0,4 đến 0,8 mm, D từ 1,0 m trở lên, sao cho i = 0,90 mm.', color: 'blue', i: { target: 0.9, tol: 0.01 }, a: { min: 0.4, max: 0.8 }, D: { min: 1.0 } }
  ];
  const SYM = { lambda: 'λ', a: 'a', D: 'D' };
  const UNIT = { lambda: ' nm', a: ' mm', D: ' m' };
  /* Trả về {ok, checks:[{label, ok}], i} – dùng chung cho server (chấm) và client (hiển thị trực tiếp) */
  function checkPuzzle(pz, e) {
    const i = e.lambda * e.D / e.a / 1000, checks = [];
    checks.push({ label: 'i = ' + pz.i.target.toFixed(2).replace('.', ',') + ' mm (hiện tại ' + i.toFixed(2).replace('.', ',') + ')', ok: Math.abs(i - pz.i.target) <= pz.i.tol + 1e-9 });
    if (pz.color) { const c = COLORS[pz.color]; checks.push({ label: 'Ánh sáng ' + c[2] + ' (' + c[0] + '–' + c[1] + ' nm)', ok: e.lambda >= c[0] && e.lambda <= c[1] }); }
    for (const k of ['lambda', 'a', 'D']) {
      const r = pz[k]; if (!r) continue;
      const f = v => String(v).replace('.', ',') + UNIT[k];
      if (r.fixed !== undefined) checks.push({ label: SYM[k] + ' = ' + f(r.fixed), ok: Math.abs(e[k] - r.fixed) < 1e-6 });
      if (r.min !== undefined) checks.push({ label: SYM[k] + ' ≥ ' + f(r.min), ok: e[k] >= r.min - 1e-9 });
      if (r.max !== undefined) checks.push({ label: SYM[k] + ' ≤ ' + f(r.max), ok: e[k] <= r.max + 1e-9 });
    }
    return { ok: checks.every(c => c.ok), checks, i };
  }
  const BADGES = [
    { id: 'rookie', name: 'Thực tập sinh', desc: 'Hoàn thành nhiệm vụ đầu tiên', color: '#72e892' },
    { id: 'basic', name: 'Người làng thông thái', desc: 'Hoàn thành 5 nhiệm vụ cơ bản', color: '#6fd8ff' },
    { id: 'colors', name: 'Bậc thầy sắc màu', desc: 'Xong thử thách cấp 2 (đỏ, lục, lam)', color: '#ff7a7a' },
    { id: 'master', name: 'Bậc thầy khoảng vân', desc: 'Xong thử thách cấp 3', color: '#ffd84a' },
    { id: 'duelist', name: 'Đấu sĩ', desc: 'Hoàn thành một ván Đấu trí', color: '#b9a0ff' },
    { id: 'perfect', name: 'Tia chớp', desc: 'Đúng cả 5 câu trong một ván Đấu trí', color: '#ff9ad0' },
    { id: 'sprint', name: 'Phản xạ nhanh', desc: 'Đúng ≥ 4 câu, trung bình dưới 5 giây/câu', color: '#ffb347' },
    { id: 'veteran', name: 'Cựu chiến binh', desc: 'Hoàn thành 5 ván Đấu trí', color: '#c0c8ff' }
  ];

  return {
    PUZZLES, COLORS, checkPuzzle, BADGES, BENCHES, SEATS, benchFacing, LANTERNS, FAUNA, CLOCK,
    TILE, W, H, grid: g, tileAt, isSolid, blocked, STAGES, NPCS, npcById, PLACES, LIMITS, DEFAULT_LOOK,
    STATION: { x: px(34), y: px(8), r: 170 },
    SPAWN: { x: px(31) + 16, y: px(24) }
  };
});

/* Dữ liệu thế giới dùng CHUNG cho server (require) và client (<script>).
 * Server dùng để kiểm tra va chạm / khoảng cách; client dùng để vẽ map. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.World = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TILE = 32, W = 40, H = 30;
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill('g'));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  const room = (x0, y0, x1, y1, floor) => { rect(x0, y0, x1, y1, 'w'); rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floor); };

  // Đường đi (p)
  rect(7, 11, 8, 14, 'p'); rect(24, 11, 25, 14, 'p'); rect(7, 13, 36, 14, 'p');
  rect(7, 14, 8, 18, 'p'); rect(35, 14, 35, 17, 'p'); rect(20, 14, 21, 26, 'p');
  rect(35, 14, 36, 26, 'p'); rect(4, 26, 21, 26, 'p');

  // Phòng thí nghiệm quang học (f) và Trạm khe Y-âng (y)
  room(1, 1, 14, 10, 'f'); set(7, 10, 'd'); set(8, 10, 'd');
  room(16, 1, 33, 11, 'y'); set(24, 11, 'd'); set(25, 11, 'd');
  // Bàn thí nghiệm (b)
  [[3, 3], [4, 3], [5, 3], [10, 3], [11, 3], [12, 3], [3, 7], [4, 7], [5, 7], [10, 7], [11, 7], [12, 7]]
    .forEach(([x, y]) => set(x, y, 'b'));
  // Thiết bị Y-âng: nguồn laser (L), tấm hai khe (S), màn quan sát (M)
  set(18, 6, 'L'); rect(23, 3, 23, 9, 'S'); rect(31, 3, 31, 9, 'M');

  // Ao nước + cây
  rect(10, 16, 14, 19, 'W');
  const tree = (x, y) => { if (g[y] && g[y][x] === 'g') g[y][x] = 't'; };
  for (let x = 0; x < W; x++) { set(x, 0, 't'); set(x, H - 1, 't'); }
  for (let y = 0; y < H; y++) { set(0, y, 't'); set(W - 1, y, 't'); }
  [[4, 14], [5, 14], [17, 17], [18, 17], [28, 20], [29, 20], [30, 21], [12, 23], [13, 24], [26, 16], [33, 22],
   [8, 22], [23, 21], [35, 3], [36, 6], [37, 9], [35, 11], [3, 18], [2, 22], [16, 28], [28, 27], [31, 25],
   [38, 14], [38, 20], [24, 18], [15, 22], [6, 28], [10, 27]].forEach(([x, y]) => tree(x, y));

  const SOLID = new Set(['w', 'W', 't', 'b', 'L', 'S', 'M']);
  const tileAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H) ? 'w' : g[ty][tx];
  const isSolid = (tx, ty) => SOLID.has(tileAt(tx, ty));

  /* Hitbox người chơi: (x,y) = tâm sprite 32x32. Chân ở y+8. */
  function blocked(x, y) {
    const pts = [[x - 8, y - 2], [x + 8, y - 2], [x - 8, y + 8], [x + 8, y + 8]];
    for (const [px, py] of pts) if (isSolid(Math.floor(px / TILE), Math.floor(py / TILE))) return true;
    return false;
  }

  const px = t => (t + 0.5) * TILE;
  const STAGES = [
    { title: 'Khoảng vân', target: { lambda: 600, a: 1.0, D: 2.0 },
      dest: { tx: 7, ty: 18, kind: 'pad', name: 'Bục thí nghiệm A' } },
    { title: 'Vị trí vân sáng', target: { lambda: 500, a: 0.5, D: 1.5 },
      dest: { tx: 35, ty: 17, kind: 'gate', name: 'Cổng kiểm tra' } },
    { title: 'Điều kiện vân tối', target: { lambda: 700, a: 2.0, D: 2.0 },
      dest: { tx: 20, ty: 26, kind: 'npc', name: 'TS. Fresnel' } },
    { title: 'Ảnh hưởng của khoảng cách hai khe', target: { lambda: 450, a: 0.8, D: 1.6 },
      dest: { tx: 35, ty: 26, kind: 'pad', name: 'Bục thí nghiệm B' } },
    { title: 'Giao thoa ánh sáng trắng', target: { lambda: 550, a: 1.1, D: 2.2 },
      dest: { tx: 4, ty: 26, kind: 'tower', name: 'Đài quan sát' } }
  ];
  STAGES.forEach(s => { s.dest.x = px(s.dest.tx); s.dest.y = px(s.dest.ty); });

  return {
    TILE, W, H, grid: g, tileAt, isSolid, blocked, STAGES,
    NPC: { x: px(7), y: px(3), name: 'GS. Young' },
    STATION: { x: px(25), y: px(6), r: 150 },
    SPAWN: { x: px(7), y: px(6) }
  };
});

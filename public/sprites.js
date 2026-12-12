/* Toàn bộ đồ họa pixel vẽ bằng code (không cần file ảnh). Sprite nhân vật 16x24 -> phóng 2x. */
const Art = (() => {
'use strict';
const { TILE, W, H } = World;

const SKIN = [{ b: '#f6d2aa', d: '#dcab84' }, { b: '#e6b88a', d: '#c9946a' }, { b: '#bf8458', d: '#9c6540' }, { b: '#7d4e34', d: '#5e3825' }];
const HAIR = ['#2a2433', '#6a4220', '#e0b84e', '#b5532a', '#cfd3dd', '#e0609f'];
const HATC = ['#2f3a7a', '#c0392b', '#2e8b57', '#e0a82e', '#6b4aa0', '#3a3d47'];
const TOPC = ['#2f62bd', '#c0392b', '#2e9e5b', '#e6b422', '#7b4fb0', '#ececf4', '#e0527a', '#2b2b35'];
const PANTC = ['#1f1f28', '#2f4a85', '#6b4a2e', '#4a4f5e', '#2e7d4f', '#8a3a3a'];
const SHOEC = ['#f4f4f8', '#2b2b35', '#c0392b', '#3a66c8'];
const OPTS = [
  { key: 'hair', label: 'Kiểu tóc', names: ['Bù xù', 'Ngắn', 'Nhọn', 'Dài'] },
  { key: 'hairColor', label: 'Màu tóc', colors: HAIR },
  { key: 'hat', label: 'Mũ', names: ['Không đội', 'Nón len', 'Lưỡi trai', 'Nón lá'] },
  { key: 'hatColor', label: 'Màu mũ', colors: HATC },
  { key: 'glass', label: 'Kính', names: ['Không', 'Kính tròn', 'Kính râm'] },
  { key: 'top', label: 'Áo', names: ['Hoodie', 'Áo thun', 'Áo khoác'] },
  { key: 'topColor', label: 'Màu áo', colors: TOPC },
  { key: 'print', label: 'Số trên áo', text: true },
  { key: 'pants', label: 'Quần', names: ['Quần đùi', 'Quần dài'] },
  { key: 'pantsColor', label: 'Màu quần', colors: PANTC },
  { key: 'shoes', label: 'Giày', colors: SHOEC },
  { key: 'acc', label: 'Phụ kiện', names: ['Không', 'Khăn quàng', 'Ba lô'] },
  { key: 'skin', label: 'Màu da', colors: SKIN.map(s => s.b) }
];

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('');
}
const lum = hex => { const n = parseInt(hex.slice(1), 16); return 0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };

/* ===================== NHÂN VẬT ===================== */
function makeSprite(L, dir, frame, blink, arm) {   // blink: mắt nhắm · arm: 0 bình thường, 1/2 = giơ tay vẫy
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 24;
  const g = cv.getContext('2d');
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const OUT = '#251b2e';
  const sk = SKIN[L.skin] || SKIN[0], skin = sk.b, skinD = sk.d;
  const hair = HAIR[L.hairColor] || HAIR[0], hairL = shade(hair, 0.28);
  const hatC = HATC[L.hatColor] || HATC[0], hatL = shade(hatC, 0.25), hatD = shade(hatC, -0.32);
  const topC = TOPC[L.topColor] || TOPC[0], topD = shade(topC, -0.28);
  const pantC = PANTC[L.pantsColor] || PANTC[0], pantD = shade(pantC, -0.3);
  const shoeC = SHOEC[L.shoes] || SHOEC[0], shoeD = shade(shoeC, -0.3);
  const packC = '#8d5a36', scarfC = '#d94b4b', scarfD = '#a53636', FR = '#3b3f66';
  const coat = L.top === 3, tee = L.top === 1, jacket = L.top === 2;
  const long = L.pants === 1 || coat;
  const lift1 = frame === 1 ? 1 : 0, lift2 = frame === 2 ? 1 : 0;
  R(3, 22, 10, 1, 'rgba(0,0,0,.28)'); R(4, 23, 8, 1, 'rgba(0,0,0,.2)');

  /* ----- các bộ phận dùng chung ----- */
  const hatTop = side => {   // mũ vẽ sau cùng (che tóc)
    const w = side ? 11 : 12;
    if (L.hat === 1) {
      R(side ? 3 : 3, 0, side ? 9 : 10, 1, hatC); R(2, 1, w, 2, hatC);
      for (const sx of side ? [5, 8] : [4, 7, 10]) R(sx, 0, 1, 3, hatD);
      R(2, 3, w, 2, hatL); R(2, 4, w, 1, hatC);
    } else if (L.hat === 2) {
      R(side ? 3 : 3, 1, side ? 9 : 10, 3, hatC); R(4, 0, side ? 7 : 8, 1, hatC); R(7, 0, 2, 1, hatD);
      if (side) { R(0, 4, 6, 1, hatD); R(3, 4, 9, 1, hatC); }
      else if (dir === 'up') { R(4, 4, 8, 1, hatD); R(6, 4, 4, 1, hatL); }
      else R(3, 4, 10, 2, hatD);
    } else if (L.hat === 3) {
      const S = '#e8d28c', D = '#c0a35a';
      R(7, 0, 2, 1, S); R(5, 1, 6, 1, S); R(3, 2, 10, 1, S); R(1, 3, 14, 1, S); R(0, 4, 16, 1, D);
      R(6, 1, 1, 1, D); R(9, 1, 1, 1, D); R(4, 2, 1, 1, D); R(8, 2, 1, 1, D); R(11, 2, 1, 1, D); R(2, 3, 1, 1, D); R(6, 3, 1, 1, D); R(10, 3, 1, 1, D); R(13, 3, 1, 1, D);
      if (dir === 'down') { R(3, 5, 1, 4, '#8a6a3a'); R(12, 5, 1, 4, '#8a6a3a'); }
    }
  };
  const printOn = () => {
    const s = String(L.print || '');
    if (!s || !(L.top === 0 || L.top === 1)) return;
    const col = lum(topC) > 170 ? '#22222c' : '#f6f6fb';
    const xs = s.length === 1 ? [6] : [5, 9];
    [...s].slice(0, 2).forEach((ch, i) => {
      const bits = DIGITS[ch]; if (!bits) return;
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (bits[r * 3 + c] === '1') R(xs[i] + c, 12 + r, 1, 1, col);
    });
  };

  /* ===== TRƯỚC / SAU ===== */
  if (dir === 'down' || dir === 'up') {
    const back = dir === 'up';
    // ba lô (phía sau lưng)
    if (L.acc === 2 && back) { R(2, 10, 12, 9, OUT); R(3, 11, 10, 7, packC); R(3, 11, 10, 3, shade(packC, 0.15)); R(7, 13, 2, 1, '#e0c070'); R(3, 17, 10, 1, shade(packC, -0.3)); }
    // thân + tay
    if (!(L.acc === 2 && back)) {
      R(2, 10, 12, 9, OUT);
      for (const x of [3, 12]) {
        if ((arm === 1 || arm === 2 || arm === 3) && x === 12) continue;   // tay phải giơ vẫy (1,2) hoặc đang nắm tay bạn (3)
        if (arm === 4 && x === 3) continue;                                // tay trái đang nắm tay bạn
        if (coat) R(x, 12, 1, 5, '#f4f6fb');
        else if (tee) { R(x, 12, 1, 2, topC); R(x, 14, 1, 3, skin); }
        else { R(x, 12, 1, 4, topC); R(x, 16, 1, 1, topD); }
        R(x, 17, 1, 1, skin);
      }
      R(4, 11, 8, 7, coat ? '#f4f6fb' : topC); R(11, 11, 1, 7, coat ? '#d5dae8' : topD);
      if (!coat) R(4, 17, 8, 1, topD);
      if (L.top === 0) { R(5, 11, 6, back ? 3 : 2, topD); if (!back) R(7, 11, 2, 1, skin); }
      else if (tee) { R(5, 11, 6, 1, topD); if (!back) R(7, 11, 2, 1, skin); }
      else if (jacket) { R(4, 11, 8, 1, topD); if (!back) { R(7, 12, 1, 6, '#e8e8ee'); R(5, 16, 2, 1, topD); R(9, 16, 2, 1, topD); } }
      else if (coat) { R(4, 11, 2, 3, '#dfe5f2'); R(10, 11, 2, 3, '#dfe5f2'); if (!back) { R(6, 11, 4, 6, '#5a7fc0'); R(8, 14, 1, 1, '#cfd8ee'); } }
      if (!back) { printOn(); if (L.top === 0 && !(L.print)) R(5, 15, 6, 2, topD); }
    }
    // chân
    if (long) { R(4, 18, 8, 1, pantC); R(4, 19, 3, 2 - lift1, pantC); R(9, 19, 3, 2 - lift2, pantC); R(4, 19, 1, 2 - lift1, pantD); R(11, 19, 1, 2 - lift2, pantD); }
    else { R(4, 18, 8, 2, pantC); g.clearRect(7, 19, 2, 1); R(4, 19, 1, 1, pantD); R(11, 19, 1, 1, pantD); if (!lift1) R(5, 20, 2, 1, skin); if (!lift2) R(9, 20, 2, 1, skin); }
    R(4, 21 - lift1, 3, 1, shoeC); R(4, 22 - lift1, 3, 1, shoeD); R(9, 21 - lift2, 3, 1, shoeC); R(9, 22 - lift2, 3, 1, shoeD);
    if (coat) { R(4, 18, 8, 2, '#f4f6fb'); R(4, 19, 8, 1, '#d5dae8'); }
    // phụ kiện trước ngực
    if (L.acc === 2 && !back) { R(5, 12, 1, 5, '#3a3a4a'); R(10, 12, 1, 5, '#3a3a4a'); R(5, 14, 6, 1, '#3a3a4a'); }
    if (L.acc === 1) { R(3, 11, 10, 2, scarfC); R(3, 12, 10, 1, scarfD); if (!back) R(9, 13, 2, 4, scarfC); }
    // đầu
    R(2, 1, 12, 11, OUT);
    R(3, 2, 10, 9, back ? hair : skin);
    if (back) {
      R(5, 3, 4, 1, hairL);
      if (L.hair === 3) { R(2, 5, 12, 9, OUT); R(3, 5, 10, 9, hair); R(3, 2, 10, 3, hair); }
      if (L.hair === 0) { R(4, 1, 2, 1, hair); R(8, 1, 3, 1, hair); }
      if (L.hair === 2) { R(6, 0, 2, 2, hair); R(11, 0, 2, 2, hair); }
    } else {
      R(3, 10, 10, 1, skinD);
      R(3, 2, 10, 3, hair);
      if (L.hair === 0) { R(3, 5, 1, 3, hair); R(12, 5, 1, 3, hair); R(4, 5, 2, 1, hair); R(7, 5, 1, 1, hair); R(9, 5, 2, 1, hair); R(4, 1, 2, 1, hair); R(8, 1, 3, 1, hair); R(6, 2, 2, 1, hairL); R(10, 3, 2, 1, hairL); }
      else if (L.hair === 1) { R(3, 5, 1, 2, hair); R(12, 5, 1, 2, hair); R(4, 5, 3, 1, hair); R(9, 5, 3, 1, hair); R(5, 3, 3, 1, hairL); }
      else if (L.hair === 2) { R(3, 5, 1, 2, hair); R(12, 5, 1, 2, hair); R(4, 5, 2, 1, hair); R(10, 5, 2, 1, hair); R(3, 1, 2, 1, hair); R(6, 0, 2, 2, hair); R(9, 1, 2, 1, hair); R(11, 0, 2, 2, hair); }
      else { R(2, 5, 2, 9, hair); R(12, 5, 2, 9, hair); R(4, 5, 8, 1, hair); R(5, 3, 3, 1, hairL); }
      // mặt
      if (L.glass === 2) { R(4, 6, 3, 3, '#15121d'); R(9, 6, 3, 3, '#15121d'); R(7, 6, 2, 1, '#15121d'); R(4, 6, 1, 1, '#575c8f'); R(9, 6, 1, 1, '#575c8f'); }
      else {
        if (blink) { R(5, 8, 1, 1, '#1d1630'); R(10, 8, 1, 1, '#1d1630'); }          // chớp mắt: chỉ còn một vạch
        else { R(5, 7, 1, 2, '#1d1630'); R(10, 7, 1, 2, '#1d1630'); }
        if (L.glass === 1) { R(4, 6, 3, 1, FR); R(4, 9, 3, 1, FR); R(4, 7, 1, 2, FR); R(6, 7, 1, 2, FR); R(9, 6, 3, 1, FR); R(9, 9, 3, 1, FR); R(9, 7, 1, 2, FR); R(11, 7, 1, 2, FR); R(7, 7, 2, 1, FR); R(3, 7, 1, 1, FR); R(12, 7, 1, 1, FR); }
      }
      R(7, 10, 2, 1, '#b0525a');
      R(4, 9, 1, 1, 'rgba(240,120,120,.0)');
    }
    hatTop(false);
    if (arm === 1 || arm === 2) {                                     // cánh tay thực sự giơ lên và vẫy qua lại
      const sl = coat ? '#f4f6fb' : topC, fa = tee ? skin : sl;
      R(11, 11, 4, 2, sl);
      if (arm === 1) { R(14, 7, 2, 5, fa); R(14, 4, 2, 3, skin); R(13, 5, 1, 2, skin); }
      else { R(14, 8, 2, 4, fa); R(14, 5, 2, 3, skin); R(15, 3, 1, 3, skin); }
    }
  }
  /* ===== NGHIÊNG (quay mặt sang trái; hướng phải = lật ngược) ===== */
  else {
    g.save();
    if (dir === 'right') { g.translate(16, 0); g.scale(-1, 1); }
    const nearX = frame === 1 ? 5 : frame === 2 ? 9 : 7, farX = frame === 1 ? 9 : frame === 2 ? 5 : 7;
    if (L.acc === 2) { R(10, 11, 4, 8, OUT); R(10, 12, 3, 6, packC); R(10, 12, 3, 2, shade(packC, 0.15)); }
    R(4, 10, 8, 9, OUT);
    R(5, 11, 6, 7, coat ? '#f4f6fb' : topC); R(10, 11, 1, 7, coat ? '#d5dae8' : topD);
    if (L.top === 0) R(5, 11, 5, 2, topD); else R(5, 11, 4, 1, topD);
    if (L.acc === 1) { R(4, 11, 8, 2, scarfC); R(4, 12, 8, 1, scarfD); R(9, 13, 2, 3, scarfC); }
    // chân xa (tối hơn), rồi chân gần
    R(5, 18, 6, 2, pantC);
    const leg = (x, c, sc, sd) => {
      if (long) R(x, 19, 3, 2, c); else R(x + 1, 20, 2, 1, skin);
      R(x - 1, 21, 4, 1, sc); R(x - 1, 22, 4, 1, sd);
    };
    leg(farX - 1, shade(pantC, -0.25), shade(shoeC, -0.15), shoeD);
    leg(nearX - 1, pantC, shoeC, shoeD);
    if (coat) { R(5, 18, 6, 2, '#f4f6fb'); R(5, 19, 6, 1, '#d5dae8'); }
    // tay gần
    if (coat) R(6, 12, 3, 5, '#f4f6fb'); else if (tee) { R(6, 12, 3, 2, topC); R(6, 14, 3, 3, skin); } else { R(6, 12, 3, 4, topC); R(6, 15, 3, 1, topD); }
    R(6, 17, 3, 1, skin); R(6, 16, 3, 1, coat || !tee ? (coat ? '#f4f6fb' : topD) : skin);
    // đầu
    R(2, 1, 11, 11, OUT);
    R(3, 2, 9, 9, skin); R(3, 10, 9, 1, skinD); R(2, 8, 1, 1, skin);
    R(3, 2, 9, 3, hair);
    if (L.hair === 3) { R(2, 5, 10, 9, OUT); R(3, 2, 9, 3, hair); R(7, 5, 5, 9, hair); } else R(7, 5, 5, 5, hair);
    R(3, 5, 2, 1, hair);
    if (L.hair === 0) { R(4, 1, 2, 1, hair); R(8, 1, 3, 1, hair); R(7, 4, 2, 1, hairL); }
    if (L.hair === 2) { R(5, 0, 2, 2, hair); R(9, 0, 2, 2, hair); }
    if (L.glass === 2) { R(3, 6, 3, 3, '#15121d'); R(6, 7, 5, 1, '#15121d'); }
    else {
      if (blink) R(4, 8, 1, 1, '#1d1630'); else R(4, 7, 1, 2, '#1d1630');
      if (L.glass === 1) { R(3, 6, 3, 1, FR); R(3, 9, 3, 1, FR); R(3, 7, 1, 2, FR); R(5, 7, 1, 2, FR); R(6, 7, 5, 1, FR); }
    }
    R(3, 10, 2, 1, '#b0525a');
    hatTop(true);
    g.restore();
  }
  return cv;
}
const spriteCache = new Map();
function getSprite(L, dir, frame, blink, arm) {
  blink = blink ? 1 : 0; arm = arm || 0;
  const k = [L.hair, L.hairColor, L.hat, L.hatColor, L.glass, L.top, L.topColor, L.print, L.pants, L.pantsColor, L.shoes, L.acc, L.skin, dir, frame, blink, arm].join('|');
  let s = spriteCache.get(k); if (!s) { s = makeSprite(L, dir, frame, blink, arm); spriteCache.set(k, s); } return s;
}

/* ===================== TILE & CÂY ===================== */
function rnd(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const FLOORS = 'foqyvd';
function floorUnder(tx, ty) {
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const c = World.tileAt(tx + dx, ty + dy);
    if ('foqyv'.includes(c)) return c; if (c === 'c') return 'c'; if (c === 'p') return 'g';
  }
  return 'o';
}
function drawTile(c, ch, tx, ty) {
  const x = tx * TILE, y = ty * TILE;
  const P = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + a, y + b, w, h); };
  const R2 = (n, m) => Math.floor(rnd(tx, ty, n) * m) * 2;
  const speck = (n, cols, w = 2) => { for (let i = 0; i < n; i++) P(R2(i, 15), R2(i + 20, 15), w, 2, cols[i % cols.length]); };
  const grass = () => {
    P(0, 0, 32, 32, ['#4c9a3e', '#4a963b', '#509f41'][Math.floor(rnd(tx, ty, 99) * 3)]);
    speck(8, ['#418a34', '#5fae4b', '#56a444', '#3d8031']);
    for (let i = 0; i < 2; i++) { const a = R2(i + 40, 14) + 2, b = R2(i + 44, 13) + 6; P(a, b, 1, 3, '#3b7d30'); P(a + 2, b + 1, 1, 2, '#3b7d30'); P(a - 1, b + 1, 1, 2, '#6cbb55'); }
    const f = rnd(tx, ty, 77);
    if (f > 0.9) { const col = ['#ffffff', '#ff9ec0', '#ffd84a', '#b9a0ff'][Math.floor(rnd(tx, ty, 78) * 4)], a = R2(5, 12) + 4, b = R2(6, 12) + 4; P(a, b + 2, 1, 3, '#2f6f2a'); P(a - 1, b, 3, 1, col); P(a, b - 1, 1, 3, col); P(a, b, 1, 1, '#ffd84a'); }
    else if (f < 0.015) { P(12, 18, 6, 3, '#e8e0d0'); P(11, 14, 8, 4, '#d9534f'); P(13, 15, 2, 2, '#fff'); P(16, 16, 1, 1, '#fff'); }
  };
  const wood = () => { P(0, 0, 32, 32, '#b07a46'); for (let i = 0; i < 4; i++) { P(0, i * 8 + 7, 32, 1, '#8f5f33'); P(0, i * 8, 32, 1, '#c28d55'); P(((i * 11 + tx * 7) % 24) + 2, i * 8 + 1, 1, 6, '#8f5f33'); } };
  const stone = () => { P(0, 0, 32, 32, '#9a9fae'); P(0, 15, 32, 2, '#7e8394'); P(15, 0, 2, 32, '#7e8394'); P(0, 0, 15, 1, '#b4b9c7'); P(17, 17, 15, 1, '#b4b9c7'); speck(3, ['#8a8fa0', '#a9aebb']); };
  const dark = () => { P(0, 0, 32, 32, '#262a44'); P(0, 0, 32, 2, '#30355a'); P(0, 0, 2, 32, '#30355a'); speck(2, ['#2d3252']); };
  const under = () => { const f = floorUnder(tx, ty); ({ o: wood, q: stone, y: dark, f: () => { P(0, 0, 32, 32, '#cdd6e2'); }, v: wood, c: cobble, g: grass })[f](); };
  const cobble = () => { P(0, 0, 32, 32, '#a9acb8'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const sh = rnd(tx * 4 + i, ty * 4 + j, 3); P(i * 8 + 1, j * 8 + 1, 6, 6, sh > 0.5 ? '#b9bcc8' : '#9fa2ae'); } };
  switch (ch) {
    case 'g': grass(); break;
    case 'p': P(0, 0, 32, 32, '#c9a96b'); speck(6, ['#b8975a', '#d8bb80', '#a98750'], 4); for (let i = 0; i < 3; i++) P(R2(i + 60, 14), R2(i + 61, 14), 2, 2, '#8d7a55'); break;
    case 'c': cobble(); break;
    case 'o': wood(); break;
    case 'q': stone(); break;
    case 'y': dark(); break;
    case 'f': P(0, 0, 32, 32, (tx + ty) % 2 ? '#cdd6e2' : '#bcc7d6'); break;
    case 'v': wood(); P(2, 2, 28, 28, '#a8323e'); P(4, 4, 24, 24, '#c24a52'); P(6, 6, 20, 20, '#a8323e'); P(14, 10, 4, 12, '#e0b04a'); P(10, 14, 12, 4, '#e0b04a'); break;
    case 'd': wood(); P(2, 6, 28, 20, '#7a4a2a'); P(2, 6, 28, 2, '#9a6238'); P(2, 24, 28, 2, '#5a361c'); P(4, 12, 24, 2, '#6a3f22'); break;
    case 't': grass(); P(4, 24, 24, 6, 'rgba(0,0,0,.22)'); break;
    case 's': grass(); P(4, 12, 24, 16, '#26602b'); P(6, 8, 20, 14, '#2f7a35'); P(10, 6, 12, 6, '#3a8c3f'); P(8, 12, 4, 3, '#4aa650'); P(18, 16, 4, 3, '#4aa650'); P(10, 18, 2, 2, '#d9534f'); P(20, 10, 2, 2, '#d9534f'); P(4, 26, 24, 4, 'rgba(0,0,0,.2)'); break;
    case 'W': P(0, 0, 32, 32, '#2f6fb5'); for (let i = 0; i < 3; i++) P(R2(i, 12), R2(i + 4, 14), 8, 2, '#5a9ad8'); P(0, 0, 32, 2, '#2a64a6');
      { const near = n => 'W'.includes(World.tileAt(tx + n[0], ty + n[1]));
        if (!near([0, -1])) P(0, 0, 32, 3, '#9bd0ff'); if (!near([0, 1])) P(0, 29, 32, 3, '#1f4f8a'); if (!near([-1, 0])) P(0, 0, 3, 32, '#7fbaf0'); if (!near([1, 0])) P(29, 0, 3, 32, '#1f4f8a'); }
      break;
    case 'u': { // suối nông: nước trong, đáy sỏi, bờ cát (hiệu ứng dòng chảy vẽ động trong game.js)
      P(0, 0, 32, 32, '#6fb7e6'); P(0, 0, 32, 32, ((tx + ty) % 2) ? '#68b0e0' : '#76bde9');
      speck(5, ['#8fcff2', '#5ca3d4', '#c9b98a'], 3);
      const isW = n => 'uW'.includes(World.tileAt(tx + n[0], ty + n[1]));
      if (!isW([0, -1])) { P(0, 0, 32, 4, '#e2d3a0'); P(0, 4, 32, 2, '#a8d8f4'); }
      if (!isW([0, 1])) { P(0, 28, 32, 4, '#e2d3a0'); P(0, 26, 32, 2, '#a8d8f4'); }
      if (!isW([-1, 0])) { P(0, 0, 4, 32, '#e2d3a0'); P(4, 0, 2, 32, '#a8d8f4'); }
      if (!isW([1, 0])) { P(28, 0, 4, 32, '#e2d3a0'); P(26, 0, 2, 32, '#a8d8f4'); }
      break; }
    case 'N': {                                   // ghế băng gỗ: lưng ghế nằm phía sau người ngồi
      grass();
      const f = World.benchFacing(tx, ty), l = World.tileAt(tx - 1, ty) === 'N', r = World.tileAt(tx + 1, ty) === 'N';
      const x0 = l ? 0 : 3, x1 = r ? 32 : 29, w = x1 - x0;
      P(x0, 27, w, 3, 'rgba(0,0,0,.25)');
      const backY = f === 'down' ? 3 : 21;
      P(x0, backY, w, 8, '#5e3b1d'); P(x0, backY + 1, w, 2, '#9a6238'); P(x0, backY + 4, w, 2, '#9a6238');
      P(x0, 12, w, 10, '#5e3b1d'); P(x0, 12, w, 3, '#c28d55'); P(x0, 15, w, 2, '#a56a38'); P(x0, 18, w, 2, '#a56a38'); P(x0, 20, w, 2, '#7a4f2a');
      if (!l) P(x0, 22, 4, 6, '#4e2f17'); if (!r) P(x1 - 4, 22, 4, 6, '#4e2f17');
      break; }
    case 'a': P(0, 0, 32, 32, '#7a5233'); for (let i = 0; i < 4; i++) { P(0, i * 8 + 5, 32, 3, '#5e3d24'); P(0, i * 8, 32, 2, '#8d6140'); for (let k = 0; k < 4; k++) if (rnd(tx * 4 + k, ty * 4 + i, 5) > 0.2) { const a = k * 8 + 2; P(a, i * 8 - 1, 1, 3, '#58b04a'); P(a - 1, i * 8 - 2, 3, 1, '#78d062'); P(a + 2, i * 8, 2, 1, '#58b04a'); } } break;
    case 'A': P(0, 0, 32, 32, '#9a7a3e'); for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const a = k * 5 + 1, b = i * 8 + 2; P(a, b + 2, 1, 6, '#b8923c'); P(a - 1, b, 3, 3, '#e6c050'); P(a, b - 1, 1, 1, '#f3d878'); } break;
    case 'P': P(0, 0, 32, 32, ((tx + ty) % 2) ? '#5fa3b8' : '#589cb0'); P(0, 0, 32, 2, '#7cbfd2'); for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const a = k * 8 + 3, b = i * 10 + 4; P(a, b + 2, 1, 5, '#2f8a3a'); P(a - 2, b, 1, 4, '#4fae52'); P(a + 2, b + 1, 1, 4, '#4fae52'); P(a, b - 1, 1, 4, '#6cc766'); } break;
    case 'e': grass(); P(0, 11, 32, 3, '#a0693a'); P(0, 11, 32, 1, '#c28d55'); P(0, 20, 32, 3, '#a0693a'); P(0, 20, 32, 1, '#c28d55'); for (const a of [2, 26]) { P(a, 6, 4, 22, '#7a4a28'); P(a, 6, 4, 2, '#9a6238'); } break;
    case 'H': grass(); P(4, 12, 24, 16, '#c99a35'); P(6, 8, 20, 6, '#e0b84e'); P(10, 5, 12, 5, '#f0cd62'); for (let i = 0; i < 5; i++) P(6 + i * 5, 12 + (i % 2) * 5, 1, 10, '#a67c20'); P(4, 26, 24, 3, 'rgba(0,0,0,.25)'); break;
    case 'O': cobble(); P(3, 3, 26, 26, '#4d5163'); P(5, 5, 22, 22, '#8a8fa3'); P(8, 8, 16, 16, '#6a6f84'); P(9, 9, 14, 14, '#2f6fb5'); P(11, 11, 4, 2, '#9bd0ff'); P(5, 5, 22, 2, '#a9aebb'); break;
    case 'X': under(); P(3, 4, 26, 26, '#5e3b1d'); P(4, 5, 24, 24, '#a8733c'); P(4, 5, 24, 3, '#c28d55'); P(4, 15, 24, 2, '#7a4f26'); P(14, 5, 4, 24, '#7a4f26'); P(4, 27, 24, 2, '#6e4a26'); break;
    case 'Z': under(); P(1, 1, 30, 30, '#4e2f17'); P(2, 2, 28, 28, '#7a4a28'); for (let i = 0; i < 3; i++) { P(2, i * 9 + 9, 28, 2, '#9a6238'); for (let k = 0; k < 5; k++) { const col = ['#d9534f', '#ffd84a', '#6fd8ff', '#72e892', '#b9a0ff'][Math.floor(rnd(tx * 7 + k, ty * 3 + i, 1) * 5)]; P(3 + k * 5 + (i % 2), i * 9 + 3, 4, 6, col); P(3 + k * 5 + (i % 2), i * 9 + 3, 4, 1, 'rgba(255,255,255,.4)'); } } break;
    case 'V': under(); P(6, 14, 20, 6, '#3a3d4c'); P(2, 12, 28, 4, '#555a6e'); P(4, 12, 24, 1, '#8a8fa3'); P(10, 20, 12, 8, '#2d3040'); P(6, 27, 20, 3, '#3a3d4c'); P(24, 10, 6, 3, '#555a6e'); break;
    case 'U': P(0, 0, 32, 32, '#6a4a44'); for (let j = 0; j < 4; j++) { P(0, j * 8 + 7, 32, 1, '#4a3030'); P(((j % 2) * 8) + 8, j * 8, 1, 8, '#4a3030'); } P(4, 10, 24, 20, '#2a1818'); P(6, 12, 20, 18, '#140a0a'); P(8, 20, 16, 8, '#ff6a1a'); P(10, 16, 12, 12, '#ff8a2a'); P(13, 20, 6, 8, '#ffd04a'); P(15, 14, 2, 4, '#ffb030'); break;
    case 'B': under(); { const bc = (tx % 2) ? '#4a7fd6' : '#d9534f'; P(2, 3, 28, 27, '#5e3b1d'); P(3, 4, 26, 25, '#f2eee0'); P(3, 4, 12, 9, '#fff'); P(3, 14, 26, 15, bc); P(3, 14, 26, 3, shade(bc, 0.25)); P(3, 27, 26, 2, shade(bc, -0.3)); } break;
    case 'T': under(); P(1, 5, 30, 24, '#5e3b1d'); P(2, 6, 28, 20, '#a56a38'); P(2, 6, 28, 3, '#c28d55'); P(2, 24, 28, 2, '#7a4f26'); if (rnd(tx, ty, 2) > 0.4) { P(8, 12, 8, 7, '#f2f2f6'); P(10, 13, 4, 4, '#d9a05a'); P(20, 13, 6, 6, '#d9534f'); } break;
    case 'w': P(0, 0, 32, 32, '#5a4a6a'); for (let r = 0; r < 4; r++) { P(0, r * 8 + 7, 32, 1, '#3d3050'); for (let k = 0; k < 2; k++) P((r % 2) * 8 + k * 16, r * 8, 2, 8, '#3d3050'); } P(0, 0, 32, 2, '#7a6a8a'); break;
    case 'h': P(0, 0, 32, 32, '#a06c3c'); for (let k = 0; k < 4; k++) { P(k * 8, 0, 1, 32, '#7a4f2a'); P(k * 8 + 4, 5 + k * 6, 1, 3, '#8a5a30'); } P(0, 0, 32, 3, '#c28d55'); P(0, 28, 32, 4, '#6a4325'); break;
    case 'k': P(0, 0, 32, 32, '#a06c3c'); P(0, 0, 32, 3, '#c28d55'); P(0, 28, 32, 4, '#6a4325'); P(5, 5, 22, 20, '#4a2f1a'); P(7, 7, 18, 16, '#a8dcff'); P(15, 7, 2, 16, '#4a2f1a'); P(7, 14, 18, 2, '#4a2f1a'); P(8, 8, 5, 4, '#e8f6ff'); P(18, 17, 5, 4, '#cdeaff'); P(4, 24, 24, 3, '#c28d55'); break;
    case 'r': P(0, 0, 32, 32, '#a24a3a'); for (let r = 0; r < 4; r++) { P(0, r * 8 + 7, 32, 1, '#6e3228'); for (let k = 0; k < 3; k++) P(((r % 2) * 8) + k * 16, r * 8, 1, 8, '#6e3228'); } P(0, 0, 32, 2, '#c8604c'); P(0, 30, 32, 2, '#7a3a2c'); break;
    case 'b': under(); P(0, 4, 32, 25, '#5e3b1d'); P(0, 4, 32, 22, '#9b6b3a'); P(0, 4, 32, 3, '#b8864d'); P(0, 24, 32, 4, '#6e4a26'); P(8 + (tx % 2) * 10, 0, 6, 10, '#9fe3ff'); P(8 + (tx % 2) * 10, 5, 6, 5, '#4ac0ff'); P(22, 10, 6, 6, '#e8e8f0'); break;
    case 'L': dark(); P(4, 8, 24, 16, '#4a4f6a'); P(4, 8, 24, 3, '#6b7194'); P(26, 13, 6, 6, '#ff4040'); P(8, 14, 6, 2, '#2d3050'); break;
    case 'S': dark(); P(10, 0, 12, 32, '#8d93a8'); P(10, 0, 3, 32, '#a9aec2'); P(19, 0, 3, 32, '#6f7488'); break;
    case 'M': dark(); P(0, 0, 32, 32, '#e6e8f0'); P(0, 0, 2, 32, '#8a8fa3'); P(30, 0, 2, 32, '#8a8fa3'); break;
    default: grass();
  }
}
function buildMap() {
  const cv = document.createElement('canvas'); cv.width = W * TILE; cv.height = H * TILE;
  const c = cv.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) drawTile(c, World.tileAt(x, y), x, y);
  return cv;
}

/* Cây: sprite 32x48, vẽ như thực thể để người chơi đi vòng phía sau được */
function makeTree(v) {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 48;
  const c = cv.getContext('2d'), R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const base = ['#2f7d32', '#3a8a3a', '#287030'][v], lt = shade(base, 0.25), dk = shade(base, -0.3), ol = '#1b4420';
  R(5, 42, 22, 4, 'rgba(0,0,0,.25)');
  R(13, 30, 6, 14, '#6b4423'); R(13, 30, 2, 14, '#8a5a30'); R(11, 42, 10, 2, '#6b4423');
  const rows = [[2, 10, 12], [4, 6, 20], [6, 4, 24], [8, 2, 28], [10, 1, 30], [12, 0, 32], [14, 0, 32], [16, 0, 32], [18, 1, 30], [20, 2, 28], [22, 3, 26], [24, 4, 24], [26, 6, 20], [28, 9, 14]];
  for (const [y, x, w] of rows) R(x - 1, y - 1, w + 2, 4, ol);
  for (const [y, x, w] of rows) {
    R(x, y, w, 2, base);
    if (y < 16) R(x + 1, y, Math.min(8, Math.floor(w / 3)), 2, lt);
    if (y >= 18) R(x + w - 9, y, 8, 2, dk);
  }
  for (let i = 0; i < 14; i++) R(2 + Math.floor(rnd(i, v, 3) * 14) * 2, 4 + Math.floor(rnd(i, v, 4) * 12) * 2, 2, 2, i % 3 ? lt : dk);
  if (v === 1) { R(9, 12, 2, 2, '#ff6b6b'); R(20, 18, 2, 2, '#ff6b6b'); R(14, 8, 2, 2, '#ff6b6b'); }
  return cv;
}
const TREE_SPRITES = [0, 1, 2].map(makeTree);

/* Đèn lồng ven đường 16x40: tắt (ban ngày) và sáng (ban đêm) */
function makeLantern(on) {
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 40;
  const c = cv.getContext('2d'), R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  R(4, 37, 8, 3, 'rgba(0,0,0,.25)');
  R(7, 14, 2, 24, '#3a2414'); R(7, 14, 1, 24, '#5a3a22'); R(5, 35, 6, 3, '#4a2f1a');
  R(5, 12, 6, 2, '#3a2414'); R(6, 2, 4, 2, '#3a2414');
  R(3, 4, 10, 9, '#2a1a10');
  R(4, 5, 8, 7, on ? '#ffd58a' : '#a8553a');
  R(5, 6, 6, 5, on ? '#fff3c4' : '#c9694a');
  R(7, 5, 2, 7, on ? '#e8a33a' : '#7a3a28');
  R(3, 4, 10, 1, '#d9534f'); R(3, 12, 10, 1, '#d9534f');
  return cv;
}
const LANTERN_OFF = makeLantern(false), LANTERN_ON = makeLantern(true);

/* Bản đồ thu nhỏ: sz px / ô (3 cho minimap, 10 cho bản đồ lớn) */
const MINI = { g: '#4c9a3e', t: '#2d6a2b', s: '#2f7a35', p: '#c9a96b', c: '#a9acb8', W: '#2f6fb5', o: '#b07a46', q: '#9a9fae', y: '#262a44', v: '#c24a52',
  h: '#7a4f2a', k: '#7a4f2a', r: '#a24a3a', w: '#5a4a6a', d: '#7a4a2a', a: '#7a5233', A: '#e6c050', P: '#5fa3b8', e: '#a0693a', H: '#e0b84e' };
MINI.u = '#8fd0f5'; MINI.N = '#c28d55';
function buildMini(sz) {
  sz = sz || 3;
  const cv = document.createElement('canvas'); cv.width = W * sz; cv.height = H * sz;
  const c = cv.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { c.fillStyle = MINI[World.tileAt(x, y)] || '#6a5a4a'; c.fillRect(x * sz, y * sz, sz, sz); }
  return cv;
}

return { SKIN, HAIR, HATC, TOPC, PANTC, SHOEC, OPTS, getSprite, makeSprite, buildMap, buildMini, TREE_SPRITES, LANTERN_OFF, LANTERN_ON, rnd, shade };
})();

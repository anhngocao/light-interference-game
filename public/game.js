(() => {
'use strict';
const { TILE, W, H, STAGES, NPCS, STATION, PUZZLES, BADGES } = World;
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
const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');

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
const cos2 = (x, i) => Math.pow(Math.cos(Math.PI * x / i), 2);
function fringeRGB(xmm, e) {
  if (!e.white) { const I = cos2(xmm, iMM(e.lambda, e.a, e.D)), c = wl2rgb(e.lambda); return [c[0] * I, c[1] * I, c[2] * I]; }
  let r = 0, g = 0, b = 0;
  for (let k = 0; k < WL.length; k++) { const I = cos2(xmm, iMM(WL[k], e.a, e.D)); r += WL_RGB[k][0] * I; g += WL_RGB[k][1] * I; b += WL_RGB[k][2] * I; }
  return [r / WHITE0[0] * 255, g / WHITE0[1] * 255, b / WHITE0[2] * 255];
}
function intensity(xmm, e) {
  if (!e.white) return cos2(xmm, iMM(e.lambda, e.a, e.D));
  let s = 0; for (const w of WL) s += cos2(xmm, iMM(w, e.a, e.D)); return s / WL.length;
}
function paintFringes(g, n, pxPerMm, vertical, thick, e) {
  for (let i = 0; i < n; i++) {
    const c = fringeRGB((i - n / 2) / pxPerMm, e);
    g.fillStyle = `rgb(${Math.min(255, c[0]) | 0},${Math.min(255, c[1]) | 0},${Math.min(255, c[2]) | 0})`;
    if (vertical) g.fillRect(0, i, thick, 1); else g.fillRect(i, 0, 1, thick);
  }
}

/* Bàn thí nghiệm DÙNG CHUNG: ai chỉnh cuối cùng thì cả làng thấy tia sáng và vân của người đó */
const IDLE = { lambda: 600, a: 1.0, D: 2.0, white: false };
const exp = { lambda: 600, a: 1.0, D: 2.0, white: false };           // thông số trong khung thí nghiệm của mình
let bench = null;                                                    // {id,name,lambda,a,D,white} hoặc null
const benchParams = () => bench || IDLE;
const SCREEN = { tx: 39, ty: 5, rows: 7 };                           // màn quan sát trong Nhà thí nghiệm
const screenTex = document.createElement('canvas'); screenTex.width = 28; screenTex.height = SCREEN.rows * TILE;
let texSig = '';
function syncScreenTex() {
  const b = benchParams(), sig = [b.lambda, b.a, b.D, b.white].join('|');
  if (sig === texSig) return; texSig = sig;
  const g = screenTex.getContext('2d'); g.clearRect(0, 0, 28, screenTex.height);
  paintFringes(g, screenTex.height, 16, true, 28, b);
}

/* =====================================================================
 *  ÂM THANH TỔNG HỢP (Web Audio API – không cần file mp3)
 * ===================================================================== */
const Sfx = (() => {
  let ac = null, master, sfx, music, noiseBuf, muted = false, musicOn = false, timer = null, nextT = 0, beat = 0, lastTick = 0, melody = 3, musicVol = 0.8;
  try { muted = localStorage.getItem('yg-mute') === '1'; } catch (_) {}
  const btn = $('snd');
  const label = () => { btn.textContent = muted ? '♪ TẮT' : '♪ BẬT'; btn.setAttribute('aria-pressed', String(!muted)); };
  label();
  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ac = new AC(); } catch (_) { return false; }
    master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination);
    sfx = ac.createGain(); sfx.gain.value = 0.8; sfx.connect(master);
    music = ac.createGain(); music.gain.value = 0.5 * musicVol; music.connect(master);
    // vang (delay có hồi tiếp) cho nhạc nền
    const dl = ac.createDelay(2); dl.delayTime.value = 0.42;
    const fb = ac.createGain(); fb.gain.value = 0.4;
    const wet = ac.createGain(); wet.gain.value = 0.45;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    music.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  const resume = () => { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); };
  const ok = () => ac && !muted;
  function tone(f, t0, dur, type, vol, dest, f2) {
    vol = Math.max(0.0002, vol);                       // exponentialRamp không chấp nhận 0 (tiếng thú ở xa có âm lượng ~0)
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.015, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || sfx); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, type, freq, q, vol) {
    vol = Math.max(0.0002, vol);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(sfx); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }
  const arp = (notes, gap, type, vol) => { const t = ac.currentTime; notes.forEach((f, i) => tone(f, t + i * gap, 0.22, type || 'sine', vol || 0.16)); };
  const api = {
    init, resume,
    unlock() { init(); resume(); },
    step(kind, vol) {
      if (!ok()) return; const t = ac.currentTime, v = vol == null ? 1 : vol, r = Math.random();
      if (kind === 'stone') { noise(t, 0.035, 'highpass', 2600 + r * 800, 1, 0.09 * v); tone(190 + r * 40, t, 0.05, 'triangle', 0.06 * v); }
      else if (kind === 'wood') { tone(120 + r * 30, t, 0.08, 'triangle', 0.14 * v); noise(t, 0.04, 'lowpass', 500, 1, 0.07 * v); }
      else if (kind === 'water') { noise(t, 0.22, 'bandpass', 1300 + r * 500, 0.9, 0.13 * v); tone(900 + r * 700, t + 0.03, 0.07, 'sine', 0.05 * v, null, 500); tone(1200 + r * 600, t + 0.09, 0.06, 'sine', 0.04 * v); }
      else if (kind === 'dirt') { noise(t, 0.06, 'lowpass', 700 + r * 300, 0.8, 0.12 * v); }
      else { noise(t, 0.07, 'bandpass', 900 + r * 500, 0.7, 0.1 * v); noise(t, 0.05, 'highpass', 3000, 1, 0.025 * v); }
    },
    click() { if (!ok()) return; const t = ac.currentTime; tone(880, t, 0.05, 'square', 0.07); tone(1320, t + 0.03, 0.05, 'square', 0.04); },
    tick(p) { if (!ok()) return; const n = performance.now(); if (n - lastTick < 45) return; lastTick = n; tone(380 + p * 900, ac.currentTime, 0.035, 'triangle', 0.08); },
    tick2() { if (!ok()) return; tone(1500, ac.currentTime, 0.06, 'square', 0.07); },
    observe() { if (!ok()) return; const t = ac.currentTime; tone(520, t, 0.1, 'triangle', 0.18); tone(780, t + 0.09, 0.14, 'triangle', 0.18); noise(t, 0.08, 'highpass', 4000, 1, 0.05); tone(1560, t + 0.18, 0.2, 'sine', 0.07); },
    coin() { if (ok()) arp([660, 880, 1320], 0.07, 'sine', 0.18); },
    wrong() { if (!ok()) return; const t = ac.currentTime; tone(260, t, 0.25, 'sawtooth', 0.09, null, 120); },
    badge() { if (ok()) arp([523, 659, 784, 1047, 1319], 0.09, 'triangle', 0.17); },
    emote() { if (!ok()) return; const t = ac.currentTime; tone(620, t, 0.12, 'sine', 0.12, null, 980); },
    blip() { if (!ok()) return; tone(300 + Math.random() * 120, ac.currentTime, 0.04, 'square', 0.025); },
    quack(v) { if (!ok() || (v != null && v < 0.04)) return; const t = ac.currentTime, k = v == null ? 1 : v; tone(540, t, 0.09, 'sawtooth', 0.05 * k, null, 360); tone(500, t + 0.11, 0.09, 'sawtooth', 0.04 * k, null, 330); },
    ribbit(v) { if (!ok() || (v != null && v < 0.04)) return; const t = ac.currentTime, k = v == null ? 1 : v; tone(180, t, 0.07, 'square', 0.04 * k, null, 260); tone(230, t + 0.08, 0.07, 'square', 0.035 * k, null, 310); },
    hug() { if (!ok()) return; arp([784, 988, 1175, 1568], 0.09, 'sine', 0.16); setTimeout(() => { if (ok()) arp([1568, 1976, 2349], 0.07, 'triangle', 0.07); }, 420); },
    hold() { if (!ok()) return; const t = ac.currentTime; tone(440, t, 0.08, 'triangle', 0.12); tone(660, t + 0.07, 0.1, 'triangle', 0.12); },
    sit() { if (!ok()) return; const t = ac.currentTime; tone(140, t, 0.1, 'triangle', 0.14, null, 90); noise(t, 0.05, 'lowpass', 500, 1, 0.06); },
    pop() { if (!ok()) return; tone(900, ac.currentTime, 0.06, 'sine', 0.08, null, 1400); },
    /* nhạc nền Web Audio mặc định: chỉ dùng khi playlist của chủ game (public/music/) còn trống */
    start() {
      if (!init() || musicOn) return; musicOn = true; nextT = ac.currentTime + 0.15;
      timer = setInterval(schedule, 400); schedule();
    },
    stop() { musicOn = false; clearInterval(timer); timer = null; },
    isOn() { return musicOn; },
    isMuted() { return muted; },
    setVol(v) { musicVol = v; if (ac) music.gain.setTargetAtTime(0.5 * v, ac.currentTime, 0.05); },
    toggle() {
      muted = !muted; try { localStorage.setItem('yg-mute', muted ? '1' : '0'); } catch (_) {}
      init(); resume();
      if (ac) master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.05);
      label(); Player.applyMute(); if (!muted) { Player.resumeAfterUnmute(); api.click(); }
    }
  };
  /* Nhạc nền nhẹ nhàng: hợp âm C – Am – F – G (nốt dài, êm) + giai điệu gam ngũ cung ngẫu nhiên */
  const CHORDS = [[130.81, 196, 261.63, 329.63], [110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [98, 146.83, 196, 246.94]];
  const PENTA = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
  const BEAT = 0.8;
  function schedule() {
    if (!ac) return;
    while (nextT < ac.currentTime + 1.5) {
      const bar = Math.floor(beat / 4) % 4, inBar = beat % 4;
      if (inBar === 0) CHORDS[bar].forEach((f, i) => tone(f, nextT + i * 0.03, BEAT * 4.2, 'triangle', 0.07, music));
      if (Math.random() < 0.55) {
        melody = Math.max(0, Math.min(PENTA.length - 1, melody + [-2, -1, 0, 1, 2][Math.floor(Math.random() * 5)]));
        tone(PENTA[melody], nextT, 1.1, 'sine', 0.085, music);
        if (Math.random() < 0.3) tone(PENTA[melody] * 2, nextT + BEAT / 2, 0.8, 'sine', 0.03, music);
      }
      nextT += BEAT; beat++;
    }
  }
  btn.addEventListener('click', e => { e.stopPropagation(); api.toggle(); });
  return api;
})();
let audioUnlocked = false;
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { if (!audioUnlocked) { audioUnlocked = true; Sfx.unlock(); Player.onGesture(); } }, true));
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button') && e.target.id !== 'snd') Sfx.click(); }, true);

/* =====================================================================
 *  TRÌNH PHÁT NHẠC MINI – playlist độc quyền của chủ game
 *  Server liệt kê các file .mp3/.ogg/.wav trong public/music/ qua GET /api/playlist.
 *  Playlist trống / lỗi mạng -> dùng nhạc Web Audio mặc định, không bao giờ báo lỗi.
 *  Nhạc tự phát sau cú bấm chuột / phím đầu tiên (trình duyệt không cho tự phát âm thanh trước đó).
 * ===================================================================== */
const Player = (() => {
  const box = $('player'), titleEl = $('pl-title'), inner = $('pl-title-in'), playBtn = $('pl-play'), nextBtn = $('pl-next'), vol = $('pl-vol');
  const audio = new Audio(); audio.preload = 'auto';
  const DEFAULT_TITLE = 'Nhạc nền làng (mặc định)';
  let tracks = [], idx = 0, mode = 'gen', loadedUrl = '', userPaused = false, gestured = false, ready = false, fails = 0, volume = 0.8, curTitle = DEFAULT_TITLE;
  try { const v = parseFloat(localStorage.getItem('yg-vol')); if (v >= 0 && v <= 1) volume = v; } catch (_) {}
  vol.value = Math.round(volume * 100); audio.volume = volume; Sfx.setVol(volume);
  const nice = name => name.replace(/\.(mp3|ogg|wav)$/i, '');
  const playing = () => mode === 'file' ? !audio.paused : Sfx.isOn();
  function paint() { const on = playing(); playBtn.textContent = on ? '||' : '▶'; playBtn.dataset.state = on ? 'playing' : 'paused'; document.body.classList.toggle('paused', !on); }
  function setTitle(text) {                                  // tên bài: chữ chạy nhẹ qua lại nếu dài hơn khung
    curTitle = text; inner.textContent = text; inner.classList.remove('run');
    requestAnimationFrame(() => {
      const over = inner.scrollWidth - titleEl.clientWidth;
      if (over > 4) { inner.style.setProperty('--shift', -(over + 14) + 'px'); inner.style.setProperty('--dur', Math.max(5, (over + 14) / 20) + 's'); inner.classList.add('run'); }
    });
  }
  function loadTrack(i) {
    idx = ((i % tracks.length) + tracks.length) % tracks.length;
    const t = tracks[idx]; audio.src = t.url; loadedUrl = t.url; audio.muted = Sfx.isMuted(); setTitle(nice(t.title));
  }
  function playFile() { const pr = audio.play(); if (pr && pr.catch) pr.catch(() => paint()); }
  function useGen() { mode = 'gen'; audio.pause(); audio.removeAttribute('src'); loadedUrl = ''; setTitle(DEFAULT_TITLE); }
  function startPlayback() {
    if (!ready || !gestured || userPaused) return;
    if (mode === 'file') { if (!loadedUrl) loadTrack(idx); playFile(); } else Sfx.start();
    paint();
  }
  function pausePlayback() { if (mode === 'file') audio.pause(); else Sfx.stop(); paint(); }
  function next() {
    if (mode === 'file' && tracks.length) { loadTrack(idx + 1); if (gestured && !userPaused) playFile(); paint(); }
    else if (gestured && ready) { userPaused = false; Sfx.stop(); Sfx.start(); paint(); }   // nhạc mặc định: đổi sang giai điệu mới
  }
  audio.addEventListener('ended', next);
  audio.addEventListener('play', paint); audio.addEventListener('pause', paint);
  audio.addEventListener('playing', () => { fails = 0; });
  audio.addEventListener('error', () => {                    // file hỏng / không phát được -> bỏ qua; hỏng hết thì dùng nhạc mặc định
    if (mode !== 'file') return;
    if (++fails >= Math.max(1, tracks.length)) { fails = 0; tracks = []; useGen(); startPlayback(); } else next();
  });
  function applyList(list) {
    ready = true;
    const same = list.length === tracks.length && list.every((t, i) => t.url === tracks[i].url);
    if (!same) {
      const cur = tracks[idx] && tracks[idx].url;
      tracks = list;
      if (!tracks.length) { if (mode === 'file') useGen(); else setTitle(DEFAULT_TITLE); }
      else if (mode !== 'file') { Sfx.stop(); mode = 'file'; idx = 0; loadedUrl = ''; loadTrack(0); }
      else { const k = tracks.findIndex(t => t.url === cur); if (k >= 0) idx = k; else { idx = 0; loadTrack(0); } }
    }
    startPlayback(); paint();
  }
  function refresh() {
    fetch('/api/playlist', { cache: 'no-store' }).then(r => r.ok ? r.json() : { tracks: [] })
      .then(j => applyList((j && Array.isArray(j.tracks) ? j.tracks : []).filter(t => t && typeof t.url === 'string' && typeof t.title === 'string')))
      .catch(() => applyList(tracks));                       // lỗi mạng: giữ nguyên playlist hiện tại
  }
  playBtn.addEventListener('click', () => {
    if (playing()) { userPaused = true; pausePlayback(); } else { userPaused = false; gestured = true; ready = true; startPlayback(); }
  });
  nextBtn.addEventListener('click', next);
  vol.addEventListener('input', () => {
    volume = vol.value / 100; audio.volume = volume; Sfx.setVol(volume);
    try { localStorage.setItem('yg-vol', String(volume)); } catch (_) {}
  });
  addEventListener('resize', () => setTitle(curTitle));
  setTitle(DEFAULT_TITLE); paint();
  return {
    show() { box.classList.remove('hidden'); setTitle(curTitle); },
    refresh, tracks: () => tracks, mode: () => mode,
    onGesture() { gestured = true; startPlayback(); },
    applyMute() { audio.muted = Sfx.isMuted(); },
    resumeAfterUnmute() { gestured = true; startPlayback(); }
  };
})();
Player.refresh(); setInterval(Player.refresh, 300000);       // quét lại thư mục nhạc mỗi 5 phút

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
const socket = io({ reconnectionDelay: 800, reconnectionDelayMax: 4000 });
const players = new Map();       // id -> {id,name,look,x,y,tx,ty,dir,moving,seen,emote,stepT}
let me = null, quest = null, modal = null, joinedOnce = false, myName = '', joinTries = 0;
const keys = new Set(), bubbles = new Map(), floaters = [], splashes = [];
let lastSent = '', lastSendAt = 0;
const cam = { x: World.SPAWN.x - 320, y: World.SPAWN.y - 180 };
const duel = { active: false, ended: false, answered: false, choice: -1, limit: 15, deadline: 0, timer: null };
let mySeat = null, heldBy = null, holding = null, hugAsk = null, frozenUntil = 0, holdStuck = 0, lastStand = 0;
const holds = new Map();         // id người bị dắt -> {leader, until}
const hugs = new Map();          // id người chơi -> {until, partner}
const hearts = [];               // pháo tim
const camR = { x: 0, y: 0 };     // camera đã làm tròn (dùng để đổi toạ độ chuột -> thế giới)

function upsert(p) {
  let o = players.get(p.id);
  if (!o) { o = { id: p.id, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: 'down', moving: false }; players.set(p.id, o); }
  Object.assign(o, { name: p.name, look: sanitizeLook(p.look), score: p.score, stage: p.stage });
  if (!(me && o.id === me.id)) o.sit = !!p.sit;
  if (p.x !== undefined && !(me && o.id === me.id) && !o.seen) { o.x = o.tx = p.x; o.y = o.ty = p.y; o.dir = p.dir || 'down'; o.seen = true; }
  return o;
}
const readSaves = () => { try { return JSON.parse(localStorage.getItem('yg-saves') || '{}') || {}; } catch (_) { return {}; } };
const sendJoin = () => socket.emit('join', { name: myName, look: myLook, save: readSaves()[myName.toLowerCase()] });
/* Server gửi "token" thành tích (điểm, huy hiệu, tiến độ) có chữ ký mỗi khi có thay đổi; lưu lại để khôi phục cả khi server khởi động lại */
socket.on('save', s => { try { const m = readSaves(); m[myName.toLowerCase()] = s.token; localStorage.setItem('yg-saves', JSON.stringify(m)); } catch (_) {} });
$('join-form').addEventListener('submit', e => {
  e.preventDefault();
  $('join-err').textContent = ''; myName = $('name').value.trim();
  Sfx.unlock(); sendJoin();
});
try { $('name').value = localStorage.getItem('yg-name') || ''; } catch (_) {}
socket.on('join:error', msg => {
  if (joinedOnce) { if (joinTries++ < 6) setTimeout(sendJoin, 1500); else toast(msg, 'err'); }   // tên cũ còn giữ chỗ tạm thời sau khi rớt mạng
  else $('join-err').textContent = msg;
});
socket.on('connect_error', () => { if (!joinedOnce) $('join-err').textContent = 'Chưa kết nối được server. Hãy kiểm tra server đã chạy (npm start) chưa.'; });
socket.on('connect', () => { if (joinedOnce) { joinTries = 0; sendJoin(); toast('Đã kết nối lại.', 'ok'); } });
socket.on('disconnect', () => toast('Mất kết nối server. Đang thử kết nối lại...', 'err'));
socket.on('joined', d => {
  try { localStorage.setItem('yg-name', d.me.name); localStorage.setItem('yg-look', JSON.stringify(myLook)); } catch (_) {}
  const first = !joinedOnce; joinedOnce = true; myName = d.me.name;
  players.clear();
  me = upsert(d.me); me.seen = true;
  quest = d.quest; bench = d.bench || null;
  applyRoster(d.roster);
  $('join').classList.add('hidden');
  ['hud-quest', 'hud-right', 'help', 'chat', 'dock'].forEach(id => $(id).classList.remove('hidden'));
  $('me-name').textContent = me.name;
  cam.x = me.x - vw / 2; cam.y = me.y - vh / 2;
  updateQuestHud(); drawFace($('me-face'), me.look, true);
  if (d.clock) CLK = { off: d.clock.now - Date.now(), epoch: d.clock.epoch, day: d.clock.day, start: d.clock.start };
  if (d.restored) toast('Đã khôi phục thành tích từ trình duyệt của bạn.', 'ok');
  holds.clear(); hugs.clear(); heldBy = null; holding = null; mySeat = null; hugAsk = null; frozenUntil = 0; updateHoldBar(); showAsk();
  Player.show();
  if (first) { setTimeout(() => $('help').classList.add('faded'), 25000); }
  if (first) { Sfx.unlock(); Player.onGesture(); addChatLine('', 'Chào mừng bạn đến Làng Y-âng! Nhấn Enter để chat, bấm chuột vào bạn bè để dắt tay hoặc ôm.', '', true); }
});
function applyRoster(r) {
  const ids = new Set(r.players.map(p => p.id));
  for (const id of [...players.keys()]) if (!ids.has(id)) players.delete(id);
  r.players.forEach(upsert);
  $('online').textContent = r.online;
  const ol = $('board'); ol.textContent = '';
  let rank = 0;
  r.board.forEach((b, i) => {
    const li = document.createElement('li'); const mine = me && b.name === me.name; if (mine) { li.className = 'me'; rank = i + 1; }
    const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = i + 1;
    const nm = document.createElement('span'); nm.className = 'nm' + (b.online ? ' on' : ''); nm.textContent = b.name;
    if (b.badges) { const s = document.createElement('small'); s.textContent = ' ★' + b.badges; nm.append(s); }
    const sc = document.createElement('span'); sc.textContent = b.score;
    li.append(rk, nm, sc); ol.appendChild(li);
  });
  $('myrank').textContent = rank ? `Hạng của bạn: #${rank}` : 'Chưa vào top 10';
}
socket.on('roster', applyRoster);
socket.on('state', list => {
  for (const [id, x, y, dir, mv, sit] of list) {
    const o = players.get(id); if (!o) continue;
    if (me && id === me.id) { if (heldBy) { me.tx = x; me.ty = y; me.dir = dir; me.moving = !!mv; } continue; }   // đang bị dắt: vị trí của mình do SERVER quyết định
    o.tx = x; o.ty = y; o.dir = dir; o.moving = !!mv; o.sit = !!sit;
  }
});
socket.on('snap', s => { if (me) { me.x = s.x; me.y = s.y; } });
socket.on('toast', t => { toast(t.text, t.type); if (t.type === 'err') Sfx.wrong(); });
socket.on('quest:state', q => { quest = q; updateQuestHud(); if (modal === 'lab') refreshLab(); });
socket.on('quest:question', showQuestion);
socket.on('quest:result', onResult);
socket.on('reward', r => { toast(r.text + ' +' + r.points + ' điểm', 'ok'); addFloater('+' + r.points); Sfx.coin(); });
socket.on('badge', b => {
  const d = BADGES.find(x => x.id === b.id); if (!d) return;
  toast('Huy hiệu mới: ' + d.name + '!', 'ok'); Sfx.badge();
});
socket.on('bench', b => { bench = b; if (modal === 'lab') { updateBenchNote(); drawLabVisuals(); } });
socket.on('emote', m => { const o = players.get(m.id); if (!o) return; o.emote = { e: m.e, until: performance.now() + 2600 }; if (me && m.id !== me.id) Sfx.emote(); });
socket.on('chat', m => {
  bubbles.set(m.id, { text: m.text, until: performance.now() + 5500 });
  addChatLine(m.name, m.text, me && m.id === me.id ? 'mine' : '', false);
});
/* Lịch sử chat không tự biến mất: luôn hiện ~6 dòng gần nhất trên nền mờ; khi gõ chat thì sáng rõ và cuộn xem lại được */
function addChatLine(name, text, cls, sys) {
  const log = $('chatlog'), stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
  const d = document.createElement('div'); d.className = (cls || '') + (sys ? ' sys' : '');
  if (name) { const b = document.createElement('b'); b.textContent = name + ': '; d.append(b); }
  d.append(document.createTextNode(text)); log.append(d);
  while (log.children.length > 120) log.firstChild.remove();
  if (stick || !$('chat').classList.contains('active')) log.scrollTop = log.scrollHeight;
}
/* =====================================================================
 *  TƯƠNG TÁC GIỮA NGƯỜI CHƠI: ngồi ghế (E), dắt tay (F), ôm / hôn (H), menu khi bấm chuột vào người chơi
 *  Mọi toạ độ quan trọng do SERVER quyết định rồi phát cho tất cả: 'snap' (về đúng chỗ ngồi / vị trí ôm),
 *  'state' (vị trí + cờ ngồi), 'hold' và 'hug:go' (cùng toạ độ + hướng nhìn của hai người).
 * ===================================================================== */
const HOLD_END = { timeout: 'Đã dắt tay xong một đoạn.', range: 'Hai bạn cách nhau quá xa nên đã buông tay.', leader: 'Đã buông tay.', follower: 'Đã buông tay.', left: 'Bạn ấy đã rời đi.', hug: 'Chuyển sang một cái ôm!' };
socket.on('sit:ok', s => { mySeat = s.seat; if (me) { me.dir = s.dir; me.moving = false; } Sfx.sit(); toast('Bạn đang ngồi. Nhấn E hoặc phím di chuyển để đứng dậy.', 'ok'); });
socket.on('sit:off', () => { mySeat = null; });
socket.on('hold', h => {
  const mineA = me && h.a === me.id, mineB = me && h.b === me.id;
  if (h.on) {
    holds.set(h.b, { leader: h.a, until: performance.now() + h.until });
    if (mineA) holding = h.b; if (mineB) { heldBy = h.a; me.tx = me.x; me.ty = me.y; }
    holdStuck = 0; if (!me || Math.hypot(me.x - (players.get(h.a) || me).x, me.y - (players.get(h.a) || me).y) < 400) Sfx.hold();
    if (mineA) toast('Bạn đang dắt tay ' + h.bn + '. Nhấn F để thả.', 'ok');
    if (mineB) toast(h.an + ' đang dắt tay bạn. Nhấn X để buông.', 'ok');
  } else {
    holds.delete(h.b);
    if (mineA) holding = null; if (mineB) heldBy = null;
    if (mineA || mineB) toast(HOLD_END[h.reason] || 'Đã buông tay.', 'ok');
  }
  updateHoldBar();
});
function updateHoldBar() {
  const bar = $('holdbar'), btn = $('holdbar-btn'), nm = id => { const o = players.get(id); return o ? o.name : 'bạn ấy'; };
  if (heldBy) { $('holdbar-txt').textContent = nm(heldBy) + ' đang dắt tay bạn.'; btn.textContent = 'Buông tay (X)'; bar.classList.remove('hidden'); }
  else if (holding) { $('holdbar-txt').textContent = 'Bạn đang dắt tay ' + nm(holding) + '.'; btn.textContent = 'Thả tay (F)'; bar.classList.remove('hidden'); }
  else bar.classList.add('hidden');
}
$('holdbar-btn').addEventListener('click', () => socket.emit('hold:stop'));
socket.on('hug:ask', a => { hugAsk = { from: a.from, name: a.name, until: performance.now() + a.ms }; showAsk(); Sfx.pop(); });
function showAsk() {
  const el = $('ask');
  if (hugAsk && performance.now() < hugAsk.until) { $('ask-txt').textContent = hugAsk.name + ' muốn ôm bạn!'; el.classList.remove('hidden'); }
  else { hugAsk = null; el.classList.add('hidden'); }
}
function acceptHug() { if (!hugAsk) return; socket.emit('hug:accept', hugAsk.from); hugAsk = null; showAsk(); }
function declineHug() { if (!hugAsk) return; socket.emit('hug:decline', hugAsk.from); hugAsk = null; showAsk(); }
$('ask-yes').addEventListener('click', acceptHug); $('ask-no').addEventListener('click', declineHug);
socket.on('hug:go', g => {
  const until = performance.now() + g.ms;
  hugs.set(g.a, { until, partner: g.b }); hugs.set(g.b, { until, partner: g.a });
  for (const [id, x, y, d] of [[g.a, g.ax, g.ay, g.ad], [g.b, g.bx, g.by, g.bd]]) {        // dùng đúng toạ độ + hướng nhìn server đã chốt
    const o = players.get(id); if (!o) continue;
    if (me && o === me) { me.x = x; me.y = y; me.dir = d; me.moving = false; frozenUntil = until; }
    else { o.x = o.tx = x; o.y = o.ty = y; o.dir = d; o.moving = false; }
  }
  if (hugAsk && (hugAsk.from === g.a || hugAsk.from === g.b)) { hugAsk = null; showAsk(); }
  spawnHearts((g.ax + g.bx) / 2, Math.min(g.ay, g.by) - 36);
  if (!me || Math.hypot(me.x - g.ax, me.y - g.ay) < 420) Sfx.hug();
});
function spawnHearts(x, y) {
  const now = performance.now(), cols = ['#e8334a', '#ff6f91', '#ffb3c6', '#ffffff'];
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5, sp = 40 + Math.random() * 80;
    hearts.push({ x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: now + i * 28, life: 1300 + Math.random() * 800, s: Math.random() < 0.4 ? 2 : 1, c: cols[i % 4] });
  }
}
function drawHearts(now) {
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i], age = now - h.t0; if (age < 0) continue;
    if (age > h.life) { hearts.splice(i, 1); continue; }
    const q = age / 1000, x = h.x + h.vx * q, y = h.y + h.vy * q + 90 * q * q;       // bắn lên rồi rơi nhẹ
    ctx.globalAlpha = Math.max(0, 1 - age / h.life); ctx.fillStyle = h.c;
    HEART.forEach((row, ry) => { for (let rx = 0; rx < 7; rx++) if (row[rx] === '#') ctx.fillRect(Math.round(x + rx * h.s), Math.round(y + ry * h.s), h.s, h.s); });
  }
  ctx.globalAlpha = 1;
}
function holdPartner(o) {
  for (const [fid, h] of holds) { if (o.id === fid) return players.get(h.leader); if (o.id === h.leader) return players.get(fid); }
  return null;
}
function drawHolds(t) {                                           // nắm tay tự nhiên: không có dây, hai bàn tay chạm nhau ở giữa
  for (const [fid, h] of holds) {
    const A = players.get(h.leader), B = players.get(fid); if (!A || !B) continue;
    const dx = B.x - A.x, dy = B.y - A.y, horiz = Math.abs(dx) >= Math.abs(dy), sg = dx >= 0 ? 1 : -1;
    const bob = (A.moving || B.moving) ? Math.round(Math.sin(t * 9)) : 0;
    const mx = (A.x + B.x) / 2 + (horiz ? 0 : 7), my = (A.y + B.y) / 2 - 7 + bob;
    for (const [P, side] of [[A, sg], [B, -sg]]) {
      const sx = horiz ? P.x + side * 7 : P.x + 7, sy = P.y - 17, sleeve = Art.TOPC[(P.look || {}).topColor] || '#2f62bd';
      ctx.lineCap = 'butt'; ctx.strokeStyle = '#251b2e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.stroke();
      ctx.strokeStyle = sleeve; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.stroke();
    }
    ctx.fillStyle = '#251b2e'; ctx.fillRect(Math.round(mx) - 3, Math.round(my) - 3, 6, 6);
    ctx.fillStyle = '#f1c27d'; ctx.fillRect(Math.round(mx) - 2, Math.round(my) - 2, 4, 4);
  }
}
const nearPlayer = () => {
  if (!me) return null; let best = null, bd = 56;
  for (const o of players.values()) { if (o === me || !o.seen) continue; const d = Math.hypot(o.x - me.x, o.y - me.y); if (d < bd) { bd = d; best = o; } }
  return best;
};
function seatNear() {
  if (!me || mySeat) return null; let best = null, bd = 56;
  for (const st of World.SEATS) {
    const d = Math.hypot(me.x - st.x, me.y - st.y); if (d >= bd) continue;
    const taken = [...players.values()].some(o => o !== me && o.seen && o.sit && Math.hypot(o.x - st.x, o.y - st.y) < 14);
    if (!taken) { bd = d; best = st; }
  }
  return best;
}
function toggleHold() {
  if (!me || modal) return;
  if (holding || heldBy) { socket.emit('hold:stop'); return; }
  const o = nearPlayer(); if (!o) { toast('Hãy đứng gần một người chơi khác để dắt tay.', 'err'); return; }
  socket.emit('hold:start', o.id);
}
function tryHug() {
  if (!me || modal) return;
  if (hugAsk && performance.now() < hugAsk.until) { acceptHug(); return; }
  const o = nearPlayer(); if (!o) { toast('Hãy đứng gần một người chơi khác để ôm.', 'err'); return; }
  socket.emit('hug:req', o.id);
}
function breakFree() { if (holding || heldBy) socket.emit('hold:stop'); else if (hugAsk) declineHug(); }

/* Menu khi bấm chuột vào người chơi khác */
const pmenu = $('pmenu');
function closePlayerMenu() { pmenu.classList.add('hidden'); }
function openPlayerMenu(o, sx, sy) {
  pmenu.textContent = '';
  const h = document.createElement('h3'); h.textContent = o.name; pmenu.append(h);
  const far = Math.hypot(o.x - me.x, o.y - me.y) > 64;
  const add = (label, fn, disabled) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small ghost'; b.textContent = label; b.disabled = !!disabled; b.onclick = () => { closePlayerMenu(); fn(); }; pmenu.append(b); };
  add('Dắt tay (F)', () => socket.emit('hold:start', o.id), far || !!mySeat || !!heldBy || !!holding);
  add('Ôm / Hôn (H)', () => socket.emit('hug:req', o.id), far);
  add('Nhắn tin', () => { chatIn.focus(); chatIn.value = '@' + o.name + ' '; });
  if (far) { const sm = document.createElement('small'); sm.textContent = 'Hãy lại gần hơn để dắt tay / ôm.'; pmenu.append(sm); }
  pmenu.classList.remove('hidden');
  const r = pmenu.getBoundingClientRect();
  pmenu.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, sx + 8)) + 'px'; pmenu.style.top = Math.max(6, Math.min(innerHeight - r.height - 6, sy + 8)) + 'px';
}
canvas.addEventListener('click', ev => {
  if (!me || modal) return;
  const wx = ev.clientX / scale + camR.x, wy = ev.clientY / scale + camR.y;
  let best = null;
  for (const o of players.values()) if (o !== me && o.seen && Math.abs(wx - o.x) <= 15 && wy >= o.y - 46 && wy <= o.y + 10) best = o;
  if (best) openPlayerMenu(best, ev.clientX, ev.clientY); else closePlayerMenu();
});
document.addEventListener('pointerdown', e => { if (!pmenu.classList.contains('hidden') && !pmenu.contains(e.target) && e.target !== canvas) closePlayerMenu(); }, true);

let toastTimer;
function toast(text, type) {
  const t = $('toast'); t.textContent = text; t.className = type || 'ok'; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3600);
}
function addFloater(text) { if (me) floaters.push({ text, x: me.x, y: me.y - 56, t0: performance.now() }); }
function drawFace(cv, look, headOnly) {
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
  const s = Art.getSprite(look, 'down', 0);
  if (headOnly) c.drawImage(s, 0, 0, 16, 16, 0, 0, cv.width, cv.height);
  else { const h = cv.height, w = h * 16 / 24; c.drawImage(s, (cv.width - w) / 2, 0, w, h); }
}

/* =====================================================================
 *  HUD, NHIỆM VỤ & TƯƠNG TÁC
 * ===================================================================== */
const targetText = t => `λ = ${t.lambda} nm, a = ${fmt(t.a)} mm, D = ${fmt(t.D)} m`;
const NPC_PLACE = { farmer: 'Nhà Bác Nông', smith: 'Lò rèn', keeper: 'Kho làng', baker: 'Quán Bà Lan', chief: 'Nhà Trưởng làng' };
const stageNpc = () => (quest && !quest.finished) ? World.npcById(STAGES[quest.stage].npc) : null;

function updateBadges() {
  const box = $('badges'); box.textContent = '';
  const own = new Set(quest ? quest.badges : []);
  BADGES.forEach(b => {
    const s = document.createElement('span'); s.className = 'badge' + (own.has(b.id) ? ' own' : '');
    s.textContent = '★'; s.title = b.name + ' – ' + b.desc + (own.has(b.id) ? ' (đã đạt)' : ' (chưa đạt)');
    if (own.has(b.id)) s.style.background = b.color; box.append(s);
  });
}
function updateQuestHud() {
  if (!quest) return;
  const ul = $('q-steps'); ul.textContent = '';
  const add = (text, cls) => { const li = document.createElement('li'); li.textContent = text; li.className = cls; ul.appendChild(li); };
  if (!quest.finished) {
    const s = STAGES[quest.stage], n = stageNpc();
    $('q-head').textContent = `Nhiệm vụ ${quest.stage + 1}/${STAGES.length}: ${s.title}`;
    add(`Gặp ${n.name} (${NPC_PLACE[n.id]}) để nhận việc`, quest.accepted ? 'done' : 'now');
    add(`Tại bàn thí nghiệm Y-âng, đặt ${targetText(s.target)} rồi ghi nhận`, quest.observed ? 'done' : (quest.accepted ? 'now' : ''));
    add(`Quay lại gặp ${n.name} và trả lời câu hỏi`, quest.observed ? 'now' : '');
  } else if (quest.adv < quest.advTotal) {
    const pz = PUZZLES[quest.adv];
    $('q-head').textContent = `Thử thách ${quest.adv + 1}/${quest.advTotal} · Cấp ${pz.level}: ${pz.title}`;
    add(pz.text, 'now'); add('Nhấn E ở bàn thí nghiệm, chỉnh thông số rồi bấm "Nộp kết quả"', '');
  } else {
    $('q-head').textContent = 'Bậc thầy giao thoa!';
    add('Hoàn thành mọi nhiệm vụ và thử thách.', 'done'); add('Thách Đấu trí các NPC để leo bảng xếp hạng.', 'now');
  }
  $('q-score').textContent = 'Điểm: ' + quest.score;
  updateBadges();
}
function objective() {
  if (!quest) return null;
  if (!quest.finished) return (!quest.accepted || quest.observed) ? stageNpc() : STATION;
  return quest.adv < quest.advTotal ? STATION : null;
}
function interactionTarget() {
  if (!me || !quest) return null;
  if (mySeat) return { type: 'stand', text: 'Nhấn E hoặc phím di chuyển: đứng dậy' };
  let best = null, bd = 64;
  for (const n of NPCS) { const d = Math.hypot(me.x - n.x, me.y - n.y); if (d < bd) { bd = d; best = n; } }
  if (best) return { type: 'npc', npc: best, text: `Nhấn E: nói chuyện với ${best.name}` };
  const seat = seatNear(); if (seat) return { type: 'seat', seat, text: 'Nhấn E: ngồi xuống ghế' };
  if (Math.hypot(me.x - STATION.x, me.y - STATION.y) < STATION.r) return { type: 'station', text: 'Nhấn E: vận hành thí nghiệm Y-âng' };
  return null;
}
function interact() {
  const t = interactionTarget(); if (!t || modal) return;
  if (t.type === 'npc') talkTo(t.npc); else if (t.type === 'seat') socket.emit('sit', t.seat.id); else if (t.type === 'stand') socket.emit('stand'); else openLab();
}

/* ---- Cửa sổ ---- */
function openModal(name) { modal = name; keys.clear(); $(name).classList.remove('hidden'); }
function closeModal() {
  if (modal === 'quiz') socket.emit('quest:cancel');
  if (modal === 'duel') { clearInterval(duel.timer); if (duel.active && !duel.ended) socket.emit('duel:quit'); duel.active = false; }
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
    if (quest.adv < quest.advTotal) {
      const pz = PUZZLES[quest.adv];
      lines = [`Giỏi lắm! Còn thử thách nâng cao ${quest.adv + 1}/${quest.advTotal} (cấp ${pz.level}): ${pz.title}.`, pz.text, 'Ra bàn thí nghiệm, nhấn E, chỉnh thông số rồi bấm "Nộp kết quả". Đạt đủ điều kiện mới được tính điểm nhé!'];
    } else lines = ['Em đã là bậc thầy giao thoa ánh sáng! Hãy thách Đấu trí các NPC để leo bảng xếp hạng nhé.'];
  } else lines = n.idle;
  actions.push({ label: 'Đấu trí (tính giờ)', ghost: true, fn: () => socket.emit('duel:start', n.id) });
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
    if (T.pos % 6 === 0) Sfx.blip();
    if (T.pos >= txt.length) { clearInterval(T.timer); T.timer = null; lineDone(); }
  }, 22);
}
function talkBtn(label, fn, ghost) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small' + (ghost ? ' ghost' : ''); b.textContent = label; b.onclick = fn; return b; }
function lineDone() {
  const box = $('talk-actions'); box.textContent = '';
  if (T.i < T.lines.length - 1) box.append(talkBtn('Tiếp ▶ (E)', advance));
  else {
    T.actions.forEach(a => box.append(talkBtn(a.label, () => { closeModal(); a.fn(); }, a.ghost)));
    box.append(talkBtn('Đóng (E)', closeModal, true));
  }
}
function advance() {
  if (T.timer) { clearInterval(T.timer); T.timer = null; $('talk-text').textContent = T.lines[T.i]; lineDone(); return; }
  if (T.i < T.lines.length - 1) { T.i++; typeLine(); } else closeModal();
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

/* =====================================================================
 *  KHUNG THÍ NGHIỆM: thanh trượt mượt + vân giao thoa + đồ thị I(x)
 * ===================================================================== */
const lvScreen = $('lv-screen'), lvGraph = $('lv-graph');
const sctx = lvScreen.getContext('2d'), gctx = lvGraph.getContext('2d');
const LV = { H: 280, PPM: 20, GX0: 38, GX1: 272 };                  // 20 px / mm: thấy ±7 mm
let hoverY = null, labQueued = false, expTimer = null, expPending = false;
function labMode() { return !quest.finished ? 'basic' : (quest.adv < quest.advTotal ? 'adv' : 'free'); }
function lockedParams() {
  if (labMode() !== 'adv') return {};
  const pz = PUZZLES[quest.adv], o = {};
  for (const k of ['lambda', 'a', 'D']) if (pz[k] && pz[k].fixed !== undefined) o[k] = pz[k].fixed;
  return o;
}
function openLab() { refreshLab(); openModal('lab'); updateBenchNote(); updateViewers(); }
function refreshLab() {
  const mode = labMode(), t = $('lab-target'), btn = $('lab-observe');
  btn.classList.remove('hidden');
  if (mode === 'basic') {
    if (!quest.accepted) { t.textContent = 'Hãy gặp ' + stageNpc().name + ' (' + NPC_PLACE[stageNpc().id] + ') để nhận nhiệm vụ. Bạn vẫn có thể thử nghiệm tự do.'; t.className = 'target'; btn.disabled = true; }
    else { t.textContent = 'Nhiệm vụ: ' + targetText(STAGES[quest.stage].target) + (quest.observed ? '  ✔ đã ghi nhận' : ''); t.className = 'target' + (quest.observed ? ' ok' : ''); btn.disabled = quest.observed; }
    btn.textContent = 'Ghi nhận kết quả';
  } else if (mode === 'adv') {
    const pz = PUZZLES[quest.adv];
    t.textContent = `Thử thách ${quest.adv + 1}/${quest.advTotal} · Cấp ${pz.level}: ${pz.text}`; t.className = 'target';
    btn.textContent = 'Nộp kết quả'; btn.disabled = false;
    exp.white = false;
  } else { t.textContent = 'Bạn đã hoàn thành mọi thử thách! Cứ thoải mái thử nghiệm.'; t.className = 'target ok'; btn.classList.add('hidden'); }
  const lock = lockedParams();
  for (const k of ['lambda', 'a', 'D']) if (lock[k] !== undefined) exp[k] = lock[k];
  $('s-lambda').value = exp.lambda; $('s-a').value = exp.a; $('s-D').value = exp.D; $('s-white').checked = exp.white;
  updateLab(false);
}
function renderChecks() {
  const ul = $('lab-checks'); ul.textContent = '';
  const mode = labMode(); let list = [];
  if (mode === 'adv') list = World.checkPuzzle(PUZZLES[quest.adv], exp).checks;
  else if (mode === 'basic' && quest.accepted) {
    const t = STAGES[quest.stage].target;
    list = [{ label: `λ = ${t.lambda} nm`, ok: Math.abs(exp.lambda - t.lambda) < 1 }, { label: `a = ${fmt(t.a)} mm`, ok: Math.abs(exp.a - t.a) < 0.001 }, { label: `D = ${fmt(t.D)} m`, ok: Math.abs(exp.D - t.D) < 0.001 }];
  }
  list.forEach(c => { const li = document.createElement('li'); li.textContent = c.label; if (c.ok) li.className = 'ok'; ul.append(li); });
}
function updateLab(fromUser) {
  exp.lambda = +$('s-lambda').value; exp.a = +$('s-a').value; exp.D = +$('s-D').value; exp.white = $('s-white').checked;
  const lock = lockedParams();
  $('s-lambda').disabled = exp.white || lock.lambda !== undefined; $('s-a').disabled = lock.a !== undefined; $('s-D').disabled = lock.D !== undefined;
  $('s-white').disabled = labMode() === 'adv';
  $('v-lambda').textContent = exp.white ? 'ánh sáng trắng' : exp.lambda + ' nm';
  $('v-a').textContent = fmt(exp.a, 2) + ' mm'; $('v-D').textContent = fmt(exp.D, 2) + ' m';
  const i = iMM(exp.lambda, exp.a, exp.D);
  $('lab-data').innerHTML = exp.white
    ? 'Ánh sáng trắng: i<sub>tím</sub> ≈ ' + fmt(iMM(400, exp.a, exp.D), 2) + ' mm, i<sub>đỏ</sub> ≈ ' + fmt(iMM(700, exp.a, exp.D), 2) + ' mm.<br>Vân trung tâm trắng, hai bên là quang phổ: tím gần, đỏ xa.'
    : `i = λD/a = <b>${fmt(i, 2)} mm</b><br>Vân sáng x = k·i: ${fmt(i, 2)} · ${fmt(2 * i, 2)} · ${fmt(3 * i, 2)} mm<br>Vân tối x = (k+½)·i: ${fmt(.5 * i, 2)} · ${fmt(1.5 * i, 2)} · ${fmt(2.5 * i, 2)} mm`;
  renderChecks(); queueLabDraw();
  if (fromUser) { pushExp(); Sfx.tick(($('s-lambda').valueAsNumber - 380) / 380); }
}
/* Gửi thông số lên server (tối đa ~9 lần/giây, luôn gửi giá trị cuối) để mọi người quanh bàn thấy cùng lúc */
function pushExp() {
  if (me) bench = { id: me.id, name: me.name, lambda: exp.lambda, a: exp.a, D: exp.D, white: exp.white };
  if (expTimer) { expPending = true; return; }
  socket.emit('exp', { lambda: exp.lambda, a: exp.a, D: exp.D, white: exp.white });
  expTimer = setTimeout(() => { expTimer = null; if (expPending) { expPending = false; socket.emit('exp', { lambda: exp.lambda, a: exp.a, D: exp.D, white: exp.white }); } }, 110);
}
function queueLabDraw() { if (labQueued) return; labQueued = true; requestAnimationFrame(() => { labQueued = false; drawLabVisuals(); }); }
function drawLabVisuals() {
  if (modal !== 'lab') return;
  const e = exp, Hh = LV.H, mid = Hh / 2, rgb = e.white ? [255, 255, 255] : wl2rgb(e.lambda);
  // --- màn quan sát (vân nằm ngang)
  for (let y = 0; y < Hh; y++) {
    const c = fringeRGB((y - mid) / LV.PPM, e);
    sctx.fillStyle = `rgb(${Math.min(255, c[0]) | 0},${Math.min(255, c[1]) | 0},${Math.min(255, c[2]) | 0})`; sctx.fillRect(0, y, 90, 1);
  }
  // --- đồ thị I(x): trục dọc cùng tỉ lệ với màn, trục ngang là cường độ 0..1
  const g = gctx, x0 = LV.GX0, x1 = LV.GX1;
  g.fillStyle = '#0c0f26'; g.fillRect(0, 0, 280, Hh);
  const iw = e.white ? iMM(550, e.a, e.D) : iMM(e.lambda, e.a, e.D);
  g.font = '11px monospace'; g.textAlign = 'right';
  for (let k = -8; k <= 8; k++) {
    const y = mid + k * iw * LV.PPM, yd = mid + (k + 0.5) * iw * LV.PPM;
    if (y > 4 && y < Hh - 4) { g.fillStyle = 'rgba(255,216,74,.25)'; g.fillRect(x0, Math.round(y), x1 - x0, 1); g.fillStyle = '#ffd84a'; g.fillText(k === 0 ? '0' : 'k=' + k, x0 - 4, y + 4); }
    if (yd > 4 && yd < Hh - 4 && !e.white) { g.fillStyle = 'rgba(111,216,255,.16)'; g.fillRect(x0, Math.round(yd), x1 - x0, 1); }
  }
  g.fillStyle = '#4a5199'; g.fillRect(x0, 0, 1, Hh); g.fillRect(x1, 0, 1, Hh);
  g.fillStyle = '#9aa0cf'; g.textAlign = 'left'; g.fillText('0', x0 + 2, Hh - 3); g.textAlign = 'right'; g.fillText('I = 1', x1 - 2, 11);
  const curve = (fn, col, w, fill) => {
    g.beginPath();
    for (let y = 0; y <= Hh; y++) { const I = fn((y - mid) / LV.PPM), px = x0 + I * (x1 - x0); if (y === 0) g.moveTo(px, y); else g.lineTo(px, y); }
    g.strokeStyle = col; g.lineWidth = w; g.stroke();
    if (fill) { g.lineTo(x0, Hh); g.lineTo(x0, 0); g.closePath(); g.fillStyle = fill; g.fill(); }
  };
  if (e.white) for (const w of [450, 550, 650]) { const c = wl2rgb(w); curve(x => cos2(x, iMM(w, e.a, e.D)), `rgba(${c[0]},${c[1]},${c[2]},.45)`, 1); }
  curve(x => intensity(x, e), e.white ? '#ffffff' : `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`, 2, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},.16)`);
  // --- con trỏ đo
  if (hoverY != null) {
    const xm = (hoverY - mid) / LV.PPM, I = intensity(xm, e);
    sctx.fillStyle = 'rgba(255,255,255,.9)'; sctx.fillRect(0, hoverY, 90, 1);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x0, Math.round(hoverY), x1 - x0, 1);
    const px = x0 + I * (x1 - x0); g.fillStyle = '#fff'; g.fillRect(px - 3, hoverY - 3, 7, 7);
    g.fillStyle = 'rgba(8,10,25,.88)'; g.fillRect(x0 + 6, 16, 150, 34); g.fillStyle = '#fff'; g.font = '13px monospace'; g.textAlign = 'left';
    g.fillText('x = ' + fmt(xm, 2) + ' mm', x0 + 12, 31); g.fillText('I = ' + fmt(I, 2) + (I > 0.9 ? ' (sáng)' : I < 0.1 ? ' (tối)' : ''), x0 + 12, 45);
  }
}
for (const cv of [lvScreen, lvGraph]) {
  cv.addEventListener('mousemove', ev => { const r = cv.getBoundingClientRect(); hoverY = (ev.clientY - r.top) * (LV.H / r.height); queueLabDraw(); });
  cv.addEventListener('mouseleave', () => { hoverY = null; queueLabDraw(); });
}
function updateBenchNote() {
  const box = $('lab-bench'); if (!bench || !me || bench.id === me.id) { box.classList.add('hidden'); return; }
  $('lab-bench-txt').textContent = `${bench.name} đang điều khiển bàn: ${bench.white ? 'ánh sáng trắng' : 'λ = ' + bench.lambda + ' nm'}, a = ${fmt(bench.a, 2)} mm, D = ${fmt(bench.D, 2)} m.`;
  box.classList.remove('hidden');
}
function updateViewers() {
  if (!me) return;
  const near = [...players.values()].filter(o => o !== me && o.seen && Math.hypot(o.x - STATION.x, o.y - STATION.y) < STATION.r).map(o => o.name);
  $('lab-viewers').textContent = near.length ? 'Cùng quan sát: ' + near.slice(0, 4).join(', ') + (near.length > 4 ? '…' : '') : '';
}
$('lab-bench-copy').onclick = () => {
  if (!bench) return; const lock = lockedParams();
  if (lock.lambda === undefined) $('s-lambda').value = bench.lambda; if (lock.a === undefined) $('s-a').value = bench.a; if (lock.D === undefined) $('s-D').value = bench.D;
  if (labMode() !== 'adv') $('s-white').checked = bench.white; updateLab(true);
};
['s-lambda', 's-a', 's-D', 's-white'].forEach(id => $(id).addEventListener('input', () => updateLab(true)));
$('lab-close').onclick = closeModal;
$('lab-observe').onclick = () => {
  Sfx.observe();
  if (labMode() === 'basic') socket.emit('quest:observe', { lambda: exp.lambda, a: exp.a, D: exp.D });
  else if (labMode() === 'adv') socket.emit('adv:submit', { lambda: exp.lambda, a: exp.a, D: exp.D });
};

/* ---- Câu hỏi nhiệm vụ ---- */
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
  quest = { stage: r.stage, accepted: r.accepted, observed: r.observed, finished: r.finished, score: r.score, adv: r.adv, advTotal: r.advTotal, badges: r.badges };
  if (r.correct) {
    quizLocked = true; Sfx.coin(); addFloater('+' + r.points);
    document.querySelectorAll('#quiz-opts button').forEach(b => b.disabled = true);
    msg.className = 'ok'; msg.textContent = `Chính xác! +${r.points} điểm. ${r.explanation}`;
    const nx = $('quiz-next'); nx.classList.remove('hidden');
    nx.textContent = r.finished ? 'Hoàn thành!' : 'Chặng tiếp theo';
    nx.onclick = () => { closeModal(); toast(r.finished ? 'Cơ bản xong! Gặp Thầy Young để nhận thử thách nâng cao.' : 'Nhiệm vụ mới: hãy gặp ' + stageNpc().name + '!', 'ok'); };
  } else {
    Sfx.wrong();
    const b = document.querySelector(`#quiz-opts button[data-i="${r.choice}"]`);
    if (b) { b.classList.add('wrong'); b.disabled = true; }
    msg.className = 'err'; msg.textContent = 'Chưa đúng. Gợi ý: ' + r.hint;
  }
  updateQuestHud();
}
$('quiz-next').onclick = closeModal;

/* =====================================================================
 *  ĐẤU TRÍ GIAO THOA (quiz nhanh có tính giờ)
 * ===================================================================== */
socket.on('duel:q', q => {
  Object.assign(duel, { active: true, ended: false, answered: false, choice: -1, limit: q.limit, deadline: performance.now() + q.limit * 1000 });
  $('duel-title').textContent = 'Đấu trí với ' + q.npc;
  $('duel-n').textContent = `Câu ${q.n}/${q.total}`; $('duel-q').textContent = q.q;
  $('duel-msg').textContent = ''; $('duel-msg').className = ''; $('duel-close').textContent = 'Bỏ cuộc';
  const box = $('duel-opts'); box.textContent = '';
  q.options.forEach((t, i) => {
    const b = document.createElement('button'); b.textContent = String.fromCharCode(65 + i) + '. ' + t; b.dataset.i = i;
    b.onclick = () => answerDuel(i); box.append(b);
  });
  if (modal !== 'duel') openModal('duel');
  startDuelTimer();
});
function startDuelTimer() {
  clearInterval(duel.timer); let lastSec = 99;
  duel.timer = setInterval(() => {
    const left = Math.max(0, duel.deadline - performance.now()), sec = Math.ceil(left / 1000), frac = left / (duel.limit * 1000);
    $('duel-bar').style.width = (frac * 100) + '%'; $('duel-bar').style.background = frac > 0.5 ? '#72e892' : frac > 0.25 ? '#ffd84a' : '#ff7070';
    $('duel-time').textContent = sec + ' giây';
    if (sec <= 3 && sec !== lastSec && !duel.answered) Sfx.tick2();
    lastSec = sec;
    if (left <= 0 && !duel.answered) answerDuel(-1);
  }, 100);
}
function answerDuel(i) { if (duel.answered) return; duel.answered = true; duel.choice = i; socket.emit('duel:answer', i); }
socket.on('duel:res', r => {
  clearInterval(duel.timer); duel.answered = true;
  document.querySelectorAll('#duel-opts button').forEach(b => { b.disabled = true; if (+b.dataset.i === r.ans) b.classList.add('right'); else if (+b.dataset.i === duel.choice) b.classList.add('wrong'); });
  const msg = $('duel-msg');
  if (r.correct) { msg.className = 'ok'; msg.textContent = `Chính xác! +${r.pts} điểm`; Sfx.coin(); }
  else { msg.className = 'err'; msg.textContent = r.timeout ? 'Hết giờ!' : 'Sai rồi!'; Sfx.wrong(); }
});
socket.on('duel:end', r => {
  duel.ended = true; duel.active = false; clearInterval(duel.timer);
  $('duel-bar').style.width = '0%';
  $('duel-opts').textContent = ''; $('duel-q').textContent = 'Kết thúc ván Đấu trí!';
  const msg = $('duel-msg'); msg.className = r.correct >= 3 ? 'ok' : 'err';
  msg.textContent = `Đúng ${r.correct}/${r.total} câu · +${r.points} điểm` + (r.correct ? ` · trung bình ${fmt(r.avg, 1)} giây/câu` : '');
  $('duel-close').textContent = 'Đóng'; $('duel-time').textContent = '';
  if (r.points) { addFloater('+' + r.points); Sfx.badge(); }
});
$('duel-close').onclick = closeModal;

/* =====================================================================
 *  EMOTE (phím 1-4) – vẽ pixel, không dùng font emoji
 * ===================================================================== */
function sendEmote(n) { if (!me || modal) return; socket.emit('emote', n); Sfx.emote(); }
document.querySelectorAll('#emotes button').forEach(b => b.addEventListener('click', () => sendEmote(+b.dataset.e)));
const HEART = [' ## ## ', '#######', '#######', ' ##### ', '  ###  ', '   #   '];
function drawEmote(e, x, y, t) {
  const bob = Math.round(Math.sin(t * 6) * 1.5), w = 24, h = 22, bx = Math.round(x - w / 2), by = Math.round(y - h + bob);
  ctx.fillStyle = '#000'; ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
  ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, w, h); ctx.fillRect(Math.round(x) - 2, by + h, 4, 3);
  const cx = bx + w / 2, cy = by + h / 2;
  if (e === 1) {                                           // vẫy tay
    ctx.save(); ctx.translate(cx, cy + 6); ctx.rotate(Math.sin(t * 14) * 0.4);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-5, -10, 10, 14); ctx.fillRect(-8, -1, 4, 5);
    ctx.fillStyle = '#f1c27d'; ctx.fillRect(-4, -9, 8, 12); ctx.fillRect(-7, 0, 3, 3);
    ctx.fillStyle = '#6a4a2a'; for (const fx of [-2, 0, 2]) ctx.fillRect(fx, -9, 1, 5);
    ctx.restore();
  } else if (e === 2) {                                    // thả tim
    ctx.fillStyle = '#e8334a'; HEART.forEach((row, ry) => { for (let rx = 0; rx < 7; rx++) if (row[rx] === '#') ctx.fillRect(Math.round(cx - 7 + rx * 2), Math.round(cy - 6 + ry * 2), 2, 2); });
    ctx.fillStyle = '#ff9aa8'; ctx.fillRect(Math.round(cx - 5), Math.round(cy - 4), 2, 2);
  } else if (e === 3) {                                    // dấu hỏi
    ctx.fillStyle = '#2b6fd6'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText('?', cx, cy + 6);
  } else {                                                 // ý tưởng
    const blink = Math.floor(t * 4) % 2;
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(cx - 4, cy - 8, 8, 10); ctx.fillRect(cx - 6, cy - 6, 12, 6);
    ctx.fillStyle = '#fff6b0'; ctx.fillRect(cx - 3, cy - 7, 2, 3);
    ctx.fillStyle = '#8a8fa3'; ctx.fillRect(cx - 3, cy + 2, 6, 3); ctx.fillStyle = '#555a6e'; ctx.fillRect(cx - 2, cy + 5, 4, 1);
    ctx.fillStyle = blink ? '#ffb347' : '#ffd84a'; ctx.fillRect(cx - 10, cy - 4, 3, 1); ctx.fillRect(cx + 7, cy - 4, 3, 1); ctx.fillRect(cx - 1, cy - 12, 2, 2);
  }
}

/* =====================================================================
 *  ĐIỀU KHIỂN
 * ===================================================================== */
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const EMOTE_KEYS = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4 };
const chatIn = $('chat-in');
chatIn.addEventListener('keydown', e => {
  if (e.code === 'Enter') { const t = chatIn.value.trim(); if (t) socket.emit('chat', t); chatIn.value = ''; chatIn.blur(); }
  else if (e.code === 'Escape') { chatIn.value = ''; chatIn.blur(); }
  e.stopPropagation();
});
chatIn.addEventListener('focus', () => { $('chat').classList.add('active'); const l = $('chatlog'); l.scrollTop = l.scrollHeight; });
chatIn.addEventListener('blur', () => { $('chat').classList.remove('active'); const l = $('chatlog'); l.scrollTop = l.scrollHeight; });
function toggleBigMap() { if (modal === 'bigmap') closeModal(); else if (!modal) openModal('bigmap'); }
$('minimap').addEventListener('click', () => { if (me) toggleBigMap(); });
addEventListener('keydown', e => {
  if (!me) return;
  if (e.code === 'Escape') { closePlayerMenu(); if (modal === 'duel' && duel.active && !duel.ended) return; closeModal(); return; }
  if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
  if (e.code === 'KeyM' && !e.repeat) { toggleBigMap(); return; }
  if (e.code === 'KeyN' && !e.repeat) { Sfx.toggle(); return; }
  if (modal === 'talk') { if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.repeat) { advance(); e.preventDefault(); } return; }
  if (modal) return;
  if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
  else if (e.code === 'KeyE' && !e.repeat) interact();
  else if (e.code === 'KeyC' && !e.repeat) openWardrobe();
  else if (EMOTE_KEYS[e.code] && !e.repeat) sendEmote(EMOTE_KEYS[e.code]);
  else if (e.code === 'KeyF' && !e.repeat) toggleHold();
  else if (e.code === 'KeyH' && !e.repeat) tryHug();
  else if (e.code === 'KeyX' && !e.repeat) breakFree();
  else if (e.code === 'Enter') { keys.clear(); chatIn.focus(); e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
addEventListener('blur', () => keys.clear());

/* =====================================================================
 *  CẬP NHẬT
 * ===================================================================== */
const tileUnder = o => World.tileAt(Math.floor(o.x / TILE), Math.floor((o.y + 6) / TILE));
const isWaterT = T => T === 'u' || T === 'W';           // suối (nông) và Ao Làng đều lội được, đi chậm lại nhẹ
const TERRAIN = { u: 'water', W: 'water', p: 'dirt', c: 'stone', q: 'stone', y: 'stone', f: 'stone', o: 'wood', v: 'wood', d: 'wood' };
function footsteps(o, dt, isMe) {
  if (!o.moving) { o.stepT = 0.18; return; }
  o.stepT = (o.stepT || 0) + dt;
  const T0 = tileUnder(o), iv = isWaterT(T0) ? 0.42 : 0.3;
  if (o.stepT < iv) return;
  o.stepT = 0;
  let vol = 1;
  if (!isMe) { if (!me) return; vol = Math.max(0, 1 - Math.hypot(o.x - me.x, o.y - me.y) / 260) * 0.55; }
  if (vol > 0.02) Sfx.step(TERRAIN[T0] || 'grass', vol);
  if (isWaterT(T0)) splashes.push({ x: o.x, y: o.y + 6, t0: performance.now() });
}
/* Đom đóm + hạt ánh sáng nhiều màu lơ lửng (toạ độ màn hình) */
const FF = Array.from({ length: 28 }, () => ({ x: Math.random() * 640, y: Math.random() * 360, vx: (Math.random() - .5) * 10, vy: (Math.random() - .5) * 8, ph: Math.random() * 6.28 }));
const MOTES = Array.from({ length: 36 }, () => ({ x: Math.random() * 640, y: Math.random() * 360, vx: (Math.random() - .5) * 6, vy: -2 - Math.random() * 5, ph: Math.random() * 6.28, h: Math.random() * 360 }));
let benchInfoTxt = '', viewerTimer = 0;

function update(dt) {
  updateAnimals(dt);
  for (const o of players.values()) {
    if (o === me) continue;
    const k = Math.min(1, dt * 12);
    o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k;
    if (o.seen) footsteps(o, dt, false);
  }
  for (const f of FF) {
    f.x += (f.vx + Math.sin(f.ph) * 6) * dt; f.y += (f.vy + Math.cos(f.ph * 1.3) * 6) * dt; f.ph += dt;
    if (f.x < -10) f.x = vw + 10; if (f.x > vw + 10) f.x = -10; if (f.y < -10) f.y = vh + 10; if (f.y > vh + 10) f.y = -10;
  }
  for (const m of MOTES) {
    m.x += (m.vx + Math.sin(m.ph) * 4) * dt; m.y += m.vy * dt; m.ph += dt * 1.2;
    if (m.y < -10) { m.y = vh + 10; m.x = Math.random() * vw; } if (m.x < -10) m.x = vw + 10; if (m.x > vw + 10) m.x = -10;
  }
  let fx = World.SPAWN.x, fy = World.SPAWN.y;
  if (me) {
    const now = performance.now();
    let dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    let dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const frozen = now < frozenUntil;                                  // đang ôm: đứng yên
    if (mySeat) {                                                      // đang ngồi: bấm phím di chuyển để đứng dậy
      me.moving = false;
      if ((dx || dy) && now - lastStand > 450) { lastStand = now; socket.emit('stand'); }
    } else if (frozen) {
      me.moving = false;
    } else if (heldBy) {                                               // bị dắt tay: vị trí do SERVER quyết định (cùng một nguồn cho mọi màn hình), máy mình chỉ nội suy cho mượt
      if (!players.get(heldBy)) { heldBy = null; updateHoldBar(); }
      else {
        if (me.tx === undefined) { me.tx = me.x; me.ty = me.y; }
        const kk = Math.min(1, dt * 14);
        me.x += (me.tx - me.x) * kk; me.y += (me.ty - me.y) * kk;
      }
    } else {
      me.moving = !!(dx || dy);
      if (dx) me.dir = dx > 0 ? 'right' : 'left'; else if (dy) me.dir = dy > 0 ? 'down' : 'up';
      if (me.moving) {
        const len = Math.hypot(dx, dy), sp = SPEED * (isWaterT(tileUnder(me)) ? 0.7 : 1) * (holding ? 0.85 : 1);   // lội nước hoặc đang dắt bạn thì chậm hơn một chút
        dx /= len; dy /= len;
        const nx = me.x + dx * sp * dt; if (!World.blocked(nx, me.y)) me.x = nx;
        const ny = me.y + dy * sp * dt; if (!World.blocked(me.x, ny)) me.y = ny;
      }
    }
    footsteps(me, dt, true);
    const sig = `${me.moving}|${me.dir}|${Math.round(me.x)}|${Math.round(me.y)}`;
    if (!mySeat && !frozen && !heldBy && sig !== lastSent && now - lastSendAt > 50) {
      socket.emit('move', { x: me.x, y: me.y, dir: me.dir, moving: me.moving });
      lastSent = sig; lastSendAt = now;
    }
    fx = me.x; fy = me.y;
    // thông tin bàn thí nghiệm dùng chung khi đứng gần
    const near = Math.hypot(me.x - STATION.x, me.y - STATION.y) < STATION.r + 40, bi = $('bench-info');
    let txt = '';
    if (near && !modal) {
      if (bench) { const b = bench, i = iMM(b.lambda, b.a, b.D); txt = `<b>${b.id === me.id ? 'Bạn' : b.name}</b> đang thí nghiệm: ${b.white ? 'ánh sáng trắng' : 'λ = ' + b.lambda + ' nm'}, a = ${fmt(b.a, 2)}, D = ${fmt(b.D, 2)} → i = ${fmt(i, 2)} mm`; }
      else txt = 'Bàn thí nghiệm đang trống — nhấn E để thử!';
    }
    if (txt !== benchInfoTxt) { benchInfoTxt = txt; if (txt) { bi.innerHTML = txt; bi.classList.remove('hidden'); } else bi.classList.add('hidden'); }
    viewerTimer += dt; if (viewerTimer > 1) { viewerTimer = 0; if (modal === 'lab') updateViewers(); }
  }
  const k = Math.min(1, dt * 8);
  cam.x += (fx - vw / 2 - cam.x) * k; cam.y += (fy - vh / 2 - cam.y) * k;
  const mw = W * TILE, mh = H * TILE;
  cam.x = mw <= vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, cam.x));
  cam.y = mh <= vh ? (mh - vh) / 2 : Math.max(0, Math.min(mh - vh, cam.y));
  const t = interactionTarget(), pr = $('prompt');
  if (t && !modal) { pr.textContent = t.text; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
  // gợi ý tương tác khi đứng gần người chơi khác
  const pp = $('prompt-pl'); let ptxt = '';
  if (me && !modal) {
    const o = nearPlayer();
    if (heldBy) ptxt = 'X: buông tay';
    else if (holding) ptxt = 'F: thả tay';
    else if (o) ptxt = mySeat ? `${o.name} · H: ôm` : `${o.name} · F: dắt tay · H: ôm`;
  }
  if (ptxt) { pp.textContent = ptxt; pp.classList.remove('hidden'); } else pp.classList.add('hidden');
  if (hugAsk && performance.now() > hugAsk.until) showAsk();
}

/* =====================================================================
 *  VẼ
 * ===================================================================== */
const mapCanvas = Art.buildMap(), miniBase = Art.buildMini(3);
const mini = $('minimap'), mctx = mini.getContext('2d');
const TREES = [], SWAY = [], POND = [], STREAM = [], WINDOWS = [];
for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
  const c = World.tileAt(tx, ty);
  if (c === 't') TREES.push({ x: tx * TILE, y: ty * TILE - 16, sortY: ty * TILE + 30, v: Math.floor(Art.rnd(tx, ty, 11) * 3) });
  else if (c === 'g' && Art.rnd(tx, ty, 50) > 0.55) SWAY.push({ x: tx * TILE + (Art.rnd(tx, ty, 51) * 28 | 0), y: ty * TILE + 8 + (Art.rnd(tx, ty, 52) * 20 | 0), ph: Art.rnd(tx, ty, 53) * 6.28, k: 0 });
  else if (c === 'A' || c === 'P') for (let i = 0; i < 3; i++) SWAY.push({ x: tx * TILE + 4 + (Art.rnd(tx, ty, 60 + i) * 24 | 0), y: ty * TILE + 10 + (Art.rnd(tx, ty, 70 + i) * 18 | 0), ph: Art.rnd(tx, ty, 80 + i) * 6.28, k: c === 'A' ? 1 : 2 });
  else if (c === 'W') POND.push([tx, ty]);
  else if (c === 'u') STREAM.push([tx, ty]);
  else if (c === 'k') WINDOWS.push([tx * TILE + 16, ty * TILE + 16]);
}
const RIPPLE_CENTERS = [[1240, 534], [1296, 572], [1322, 530], [1262, 592], [1334, 590], [1230, 560]];   // trong Ao Làng thu nhỏ (x 1216-1344, y 512-608)

/* =====================================================================
 *  NGÀY – CHIỀU TÀ – ĐÊM (đồng hồ chung do server cấp: 1 ngày làng = 12 phút thật)
 *  Thêm ?hour=21 vào địa chỉ để xem thử một giờ cụ thể.
 * ===================================================================== */
let CLK = null, curNight = 0;
const FORCE_HOUR = (() => { const v = parseFloat(new URLSearchParams(location.search).get('hour')); return Number.isFinite(v) ? ((v % 24) + 24) % 24 : null; })();
function worldHour() {
  if (FORCE_HOUR !== null) return FORCE_HOUR;
  const day = CLK ? CLK.day : 12 * 60000, srv = Date.now() + (CLK ? CLK.off : 0), epoch = CLK ? CLK.epoch : 0, start = CLK ? CLK.start : 9;
  const ph = ((((srv - epoch) % day) + day) % day) / day;
  return (ph * 24 + start) % 24;
}
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function dayInfo() {
  const h = worldHour(); let night, dusk = 0;
  if (h >= 20 || h < 5) night = 1; else if (h >= 17.5) night = smooth((h - 17.5) / 2.5); else if (h < 7.5) night = 1 - smooth((h - 5) / 2.5); else night = 0;
  if (h >= 16.5 && h < 20) dusk = Math.sin(Math.PI * (h - 16.5) / 3.5); else if (h >= 5 && h < 7.5) dusk = 0.6 * Math.sin(Math.PI * (h - 5) / 2.5);
  return { h, night, dusk, label: (h >= 20 || h < 5) ? 'Đêm' : h < 7.5 ? 'Bình minh' : h < 16.5 ? 'Ban ngày' : 'Chiều tà' };
}
const darkCv = document.createElement('canvas'), dctx = darkCv.getContext('2d');
function lightHole(wx, wy, r, a) {                             // khoét một vùng sáng trong lớp bóng đêm (toạ độ thế giới)
  const sx = (wx - camR.x) * scale, sy = (wy - camR.y) * scale, rr2 = r * scale;
  if (sx < -rr2 || sy < -rr2 || sx > canvas.width + rr2 || sy > canvas.height + rr2) return;
  const g = dctx.createRadialGradient(sx, sy, 0, sx, sy, rr2);
  g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  dctx.fillStyle = g; dctx.fillRect(sx - rr2, sy - rr2, rr2 * 2, rr2 * 2);
}
function drawNightLayer(t, di) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (di.dusk > 0.01) { ctx.fillStyle = `rgba(255,120,50,${0.17 * di.dusk})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }   // ráng chiều
  if (di.night < 0.02) return;
  if (darkCv.width !== canvas.width || darkCv.height !== canvas.height) { darkCv.width = canvas.width; darkCv.height = canvas.height; }
  dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, darkCv.width, darkCv.height);
  dctx.fillStyle = `rgba(10,16,52,${0.6 * di.night})`; dctx.fillRect(0, 0, darkCv.width, darkCv.height);
  dctx.globalCompositeOperation = 'destination-out';
  const fl = 0.9 + 0.1 * Math.sin(t * 7);
  for (const L of World.LANTERNS) lightHole(L.x, L.y - 30, 78, 0.95 * fl);                 // đèn lồng ven đường
  for (const [wx, wy] of WINDOWS) lightHole(wx, wy, 46, 0.75);                              // cửa sổ nhà
  lightHole(49 * TILE, 4.5 * TILE, 120, 0.9); lightHole(26 * TILE - 4, 8.5 * TILE, 72, 0.8); lightHole(39.5 * TILE, 8.5 * TILE, 100, 0.7);   // lò rèn, laser, màn
  for (const o of players.values()) if (o.seen || o === me) lightHole(o.x, o.y - 10, o === me ? 96 : 56, o === me ? 0.5 : 0.35);
  dctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkCv, 0, 0);
  // ánh sáng ấm cộng thêm quanh đèn lồng và cửa sổ
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.setTransform(scale, 0, 0, scale, -camR.x * scale, -camR.y * scale);
  for (const L of World.LANTERNS) { if (L.x < camR.x - 90 || L.x > camR.x + vw + 90 || L.y < camR.y - 60 || L.y > camR.y + vh + 90) continue; glow(L.x, L.y - 30, 66, [255, 190, 90], 0.4 * di.night * fl); }
  for (const [wx, wy] of WINDOWS) { if (wx < camR.x - 40 || wx > camR.x + vw + 40 || wy < camR.y - 40 || wy > camR.y + vh + 40) continue; rect(ctx, wx - 9, wy - 8, 18, 16, `rgba(255,205,120,${0.55 * di.night})`); glow(wx, wy, 34, [255, 190, 90], 0.28 * di.night); }
  ctx.restore();
}

/* =====================================================================
 *  THÚ VẬT QUANH LÀNG (mô phỏng trên từng máy, chỉ để trang trí):
 *  vịt bơi + "quạc" trên Ao Làng, thỏ nhảy ở bãi cỏ, gà con mổ thóc cạnh quảng trường, ếch quanh suối và lá sen
 * ===================================================================== */
const FA = World.FAUNA, animals = [], GRAINS = [];
const rr = (a, b) => a + Math.random() * (b - a);
const spotFree = (x, y) => { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE), T = World.tileAt(tx, ty); return !World.isSolid(tx, ty) && (T === 'g' || T === 'p'); };
const inZone = (z, x, y) => x >= z.x0 * TILE + 4 && x <= (z.x1 + 1) * TILE - 4 && y >= z.y0 * TILE + 6 && y <= (z.y1 + 1) * TILE - 4;
function pickIn(z) { for (let i = 0; i < 40; i++) { const x = rr(z.x0 * TILE + 6, (z.x1 + 1) * TILE - 6), y = rr(z.y0 * TILE + 8, (z.y1 + 1) * TILE - 6); if (spotFree(x, y)) return [x, y]; } return null; }
function nearestPlayer(a, r) {
  let best = null, bd = r;
  for (const o of players.values()) { if (!o.seen && o !== me) continue; const d = Math.hypot(o.x - a.x, o.y - a.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
const say = (a, text, ms) => { a.say = { text, until: performance.now() + (ms || 1500) }; };
const sndVol = a => me ? Math.max(0, 1 - Math.hypot(a.x - me.x, a.y - me.y) / 320) : 0;
function initAnimals() {
  const P = FA.pond;
  FA.ducks.forEach((d, i) => animals.push({ k: 'duck', x: rr(P.x0, P.x1), y: rr(P.y0, P.y1), tx: 0, ty: 0, face: i % 2 ? -1 : 1, state: 'idle', wait: rr(0.3, 2), speed: 12, body: d.body, shade: d.shade, s: d.s, quackAt: rr(2, 7), say: null, ph: Math.random() * 6 }));
  for (const z of FA.rabbits) for (let i = 0; i < z.n; i++) { const q = pickIn(z); if (q) animals.push({ k: 'rabbit', z, x: q[0], y: q[1], sx: q[0], sy: q[1], hx: q[0], hy: q[1], tx: q[0], ty: q[1], face: 1, state: 'idle', t: rr(0.5, 3), hopT: 0, air: 0, rest: 0 }); }
  for (const z of FA.chicks) {
    for (let i = 0; i < 16; i++) { const q = pickIn(z); if (q) GRAINS.push({ x: Math.round(q[0]), y: Math.round(q[1]), c: i % 3 ? '#f0d060' : '#e6b84a' }); }
    for (let i = 0; i < z.n; i++) { const q = pickIn(z); if (q) animals.push({ k: 'chick', z, x: q[0], y: q[1], tx: q[0], ty: q[1], face: 1, state: 'peck', t: rr(1, 3), pk: Math.random() * 6, speed: 18, say: null }); }
  }
  for (const z of FA.frogs) for (let i = 0; i < z.n; i++) { const q = pickIn(z); if (q) animals.push({ k: 'frog', z, x: q[0], y: q[1], sx: q[0], sy: q[1], hx: q[0], hy: q[1], tx: q[0], ty: q[1], face: -1, state: 'idle', t: rr(1, 4), hopT: 0, air: 0, rest: 0, croakAt: rr(4, 10), say: null }); }
  const L = FA.lilies;                                              // ếch trên lá sen: nhảy qua lại giữa các lá
  animals.push({ k: 'frog', pad: 0, x: L[0][0], y: L[0][1], sx: L[0][0], sy: L[0][1], hx: L[0][0], hy: L[0][1], tx: L[0][0], ty: L[0][1], face: 1, state: 'idle', t: rr(2, 5), hopT: 0, air: 0, rest: 0, croakAt: rr(3, 8), say: null });
}
function startHop(a, maxStep) {                                     // chuẩn bị một cú nhảy tối đa maxStep px về phía đích
  const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1, step = Math.min(maxStep, d);
  const hx = a.x + dx / d * step, hy = a.y + dy / d * step;
  if (a.pad === undefined && !spotFree(hx, hy)) { a.state = 'idle'; a.t = rr(0.5, 2); a.air = 0; return; }
  a.sx = a.x; a.sy = a.y; a.hx = hx; a.hy = hy; a.hopT = 0; a.state = 'hop'; if (Math.abs(dx) > 1) a.face = dx > 0 ? 1 : -1;
}
function hopStep(a, dt, dur, height, maxStep, restT) {
  a.hopT += dt / dur;
  const q = Math.min(1, a.hopT);
  a.x = a.sx + (a.hx - a.sx) * q; a.y = a.sy + (a.hy - a.sy) * q; a.air = Math.sin(q * Math.PI) * height;
  if (q < 1) return;
  a.air = 0;
  if (Math.hypot(a.tx - a.x, a.ty - a.y) < 3) { a.state = 'idle'; a.t = a.k === 'rabbit' ? rr(1, 3.5) : rr(1.5, 4); }
  else { a.state = 'rest'; a.rest = restT; }
}
function pickNear(a, r) {
  for (let i = 0; i < 12; i++) { const ang = rr(0, 6.28), d = rr(8, r), x = a.x + Math.cos(ang) * d, y = a.y + Math.sin(ang) * d; if (inZone(a.z, x, y) && spotFree(x, y)) return [x, y]; }
  return null;
}
function updateAnimals(dt) {
  const now = performance.now(), P = FA.pond;
  for (const a of animals) {
    if (a.say && a.say.until < now) a.say = null;
    if (a.k === 'duck') {
      a.ph += dt;
      const pl = nearestPlayer(a, 44);
      if (pl) { a.tx = Math.max(P.x0, Math.min(P.x1, a.x + (a.x - pl.x) * 2)); a.ty = Math.max(P.y0, Math.min(P.y1, a.y + (a.y - pl.y) * 2)); a.state = 'swim'; a.speed = 34; }   // vịt tránh người lội xuống ao
      if (a.state === 'idle') { a.wait -= dt; if (a.wait <= 0) { a.tx = rr(P.x0, P.x1); a.ty = rr(P.y0, P.y1); a.state = 'swim'; a.speed = rr(9, 17); } }
      else {
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
        if (d < 2) { a.state = 'idle'; a.wait = rr(1, 4); } else { a.x += dx / d * a.speed * dt; a.y += dy / d * a.speed * dt; if (Math.abs(dx) > 1) a.face = dx > 0 ? 1 : -1; }
      }
      a.quackAt -= dt; if (a.quackAt <= 0) { a.quackAt = rr(6, 14); say(a, 'quạc!', 1500); Sfx.quack(sndVol(a)); }
    } else if (a.k === 'rabbit') {
      if (a.state === 'idle') {
        a.t -= dt; const pl = nearestPlayer(a, 66);
        if (pl || a.t <= 0) {
          const ang = pl ? Math.atan2(a.y - pl.y, a.x - pl.x) + rr(-0.5, 0.5) : rr(0, 6.28), d = pl ? rr(34, 56) : rr(14, 42);
          const tx = a.x + Math.cos(ang) * d, ty = a.y + Math.sin(ang) * d;
          if (inZone(a.z, tx, ty) && spotFree(tx, ty)) { a.tx = tx; a.ty = ty; startHop(a, 15); } else a.t = rr(0.2, 0.8);
        }
      } else if (a.state === 'rest') { a.rest -= dt; if (a.rest <= 0) startHop(a, 15); }
      else hopStep(a, dt, 0.3, 9, 15, 0.12);
    } else if (a.k === 'chick') {
      const pl = nearestPlayer(a, 40);
      if (pl) { const ang = Math.atan2(a.y - pl.y, a.x - pl.x), tx = a.x + Math.cos(ang) * 24, ty = a.y + Math.sin(ang) * 24; if (inZone(a.z, tx, ty) && spotFree(tx, ty)) { a.tx = tx; a.ty = ty; a.state = 'walk'; a.speed = 34; } }
      if (a.state === 'peck') {
        a.pk += dt * 9; a.t -= dt;
        if (Math.random() < dt * 0.05) say(a, 'píp', 900);
        if (a.t <= 0) { const q = pickNear(a, 26); if (q) { a.tx = q[0]; a.ty = q[1]; a.state = 'walk'; a.speed = 18; } else a.t = rr(1, 2); }
      } else {
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
        if (d < 2) { a.state = 'peck'; a.t = rr(2, 5); } else { a.x += dx / d * a.speed * dt; a.y += dy / d * a.speed * dt; if (Math.abs(dx) > 1) a.face = dx > 0 ? 1 : -1; }
      }
    } else if (a.k === 'frog') {
      a.croakAt -= dt; if (a.croakAt <= 0) { a.croakAt = rr(6, 14); say(a, 'ộp ộp!', 1400); Sfx.ribbit(sndVol(a)); }
      if (a.state === 'idle') {
        a.t -= dt; const pl = a.pad === undefined ? nearestPlayer(a, 40) : null;
        if (pl || a.t <= 0) {
          if (a.pad !== undefined) { a.pad = (a.pad + 1 + Math.floor(Math.random() * (FA.lilies.length - 1))) % FA.lilies.length; a.tx = FA.lilies[a.pad][0]; a.ty = FA.lilies[a.pad][1]; startHop(a, 90); }
          else { const ang = pl ? Math.atan2(a.y - pl.y, a.x - pl.x) : rr(0, 6.28), d = rr(12, 30), tx = a.x + Math.cos(ang) * d, ty = a.y + Math.sin(ang) * d; if (inZone(a.z, tx, ty) && spotFree(tx, ty)) { a.tx = tx; a.ty = ty; startHop(a, 30); } else a.t = rr(0.3, 1); }
        }
      } else if (a.state === 'rest') { a.rest -= dt; if (a.rest <= 0) startHop(a, a.pad !== undefined ? 90 : 30); }
      else hopStep(a, dt, a.pad !== undefined ? 0.55 : 0.4, a.pad !== undefined ? 12 : 8, 30, 0.1);
    }
  }
}
function drawAnimal(a, t) {
  const f = a.face || 1, air = a.air || 0;
  const R = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(f > 0 ? dx : -dx - w, dy, w, h); };
  if (a.k !== 'duck') { ctx.fillStyle = 'rgba(0,0,0,.22)'; const w = a.k === 'rabbit' ? 10 : a.k === 'chick' ? 6 : 8; ctx.fillRect(Math.round(a.x - w / 2), Math.round(a.y - 1), w, 2); }
  ctx.save(); ctx.translate(Math.round(a.x), Math.round(a.y - air));
  if (a.k === 'duck') {
    if (a.s !== 1) ctx.scale(a.s, a.s);
    const b = Math.sin(t * 2 + a.ph) * 0.8;
    ctx.strokeStyle = 'rgba(230,245,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, 9 + (Math.sin(t * 3 + a.ph) + 1) * 1.5, 3.5, 0, 0, 6.3); ctx.stroke();
    R(-6, -5 + b, 11, 5, a.body); R(-5, -1 + b, 9, 1, a.shade); R(-8, -7 + b, 3, 3, a.body); R(-4, -4 + b, 6, 3, a.shade);
    R(3, -10 + b, 5, 6, a.body); R(8, -7 + b, 3, 2, '#f2a33a'); R(6, -9 + b, 1, 1, '#222');
  } else if (a.k === 'rabbit') {
    const tw = a.state === 'idle' && Math.sin(t * 5 + a.x) > 0.85 ? 1 : 0;
    R(-5, -7, 9, 6, '#ffffff'); R(-6, -5, 4, 4, '#eceff8'); R(2, -11, 6, 5, '#ffffff'); R(3, -17 + tw, 2, 7, '#ffffff'); R(6, -16, 2, 6, '#ffffff');
    R(4, -16 + tw, 1, 4, '#f6a6b8'); R(7, -15, 1, 4, '#f6a6b8'); R(8, -8, 1, 1, '#f6a6b8'); R(6, -10, 1, 1, '#222'); R(-7, -6, 2, 2, '#e8e8f2'); R(-3, -1, 5, 1, '#dcdcea');
  } else if (a.k === 'chick') {
    const dip = a.state === 'peck' && Math.sin(a.pk) > 0.4 ? 3 : 0;
    R(-3, -5, 6, 5, '#ffe066'); R(-2, -4, 3, 3, '#f4c542'); R(-4, -4, 1, 2, '#f4c542'); R(2, -8 + dip, 4, 4, '#ffe066'); R(6, -6 + dip, 2, 1, '#f2a33a'); R(4, -7 + dip, 1, 1, '#222'); R(-1, 0, 1, 2, '#f2a33a'); R(1, 0, 1, 2, '#f2a33a');
  } else {
    const th = a.state === 'idle' ? Math.round(Math.sin(t * 3 + a.x) * 0.5 + 0.5) : 0;
    R(-4, -4, 8, 4, '#4caf50'); R(-3, -1, 6, 1 + th, '#b9e0a5'); R(-4, -7, 3, 3, '#4caf50'); R(1, -7, 3, 3, '#4caf50'); R(-3, -6, 1, 1, '#ffffff'); R(2, -6, 1, 1, '#ffffff');
    R(-5, -2, 2, 2, '#3b8f3f'); R(3, -2, 2, 2, '#3b8f3f'); if (air > 2) { R(-7, -1, 3, 1, '#3b8f3f'); R(4, -1, 3, 1, '#3b8f3f'); }
  }
  ctx.restore();
  if (a.say) drawBubble(a.say.text, Math.round(a.x), Math.round(a.y - air - (a.k === 'rabbit' ? 22 : 18)));
}
function drawPond(t) {                                              // lá sen nhấp nhô trên mặt ao
  FA.lilies.forEach(([lx, ly], i) => {
    const b = Math.sin(t * 1.4 + lx) * 0.8;
    ctx.fillStyle = '#1f6f3a'; ctx.beginPath(); ctx.ellipse(lx, ly + b + 1, 11, 6, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2e8a45'; ctx.beginPath(); ctx.ellipse(lx, ly + b, 10, 5, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#4aa75f'; ctx.fillRect(Math.round(lx - 5), Math.round(ly + b - 2), 5, 1);
    if (i === 1) { ctx.fillStyle = '#ff9ec0'; ctx.fillRect(Math.round(lx + 2), Math.round(ly + b - 4), 4, 3); ctx.fillStyle = '#ffe0ec'; ctx.fillRect(Math.round(lx + 3), Math.round(ly + b - 5), 2, 2); }
  });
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
function blinkNow(o, t) {                                       // chớp mắt tự nhiên: chu kỳ riêng cho từng nhân vật, mắt nhắm ~0,16 giây
  if (o._bh === undefined) { let h = 0; for (const ch of String(o.name || o.id || '')) h = (h * 31 + ch.charCodeAt(0)) | 0; o._bh = Math.abs(h); }
  const cycle = 3 + (o._bh % 25) / 10;
  return ((t + (o._bh % 100) / 10) % cycle) > cycle - 0.16;
}
function drawActor(o, t, isNpc) {
  const now = performance.now();
  let dir = isNpc ? 'down' : o.dir, frame = 0, arm = 0, tilt = 0, blink = blinkNow(o, t);
  const seated = !isNpc && (o === me ? !!mySeat : !!o.sit);
  if (!isNpc && o.moving && !seated) frame = [1, 0, 2, 0][Math.floor(t * 8) % 4];
  if (!isNpc && o.emote && o.emote.e === 1 && o.emote.until > now) { arm = 1 + (Math.floor(t * 6) % 2); if (!seated) dir = 'down'; }   // vẫy tay: cánh tay thật sự giơ lên vẫy qua lại
  if (!arm && !isNpc && !seated) { const hp = holdPartner(o); if (hp) { const ddx = hp.x - o.x; if (Math.abs(ddx) >= Math.abs(hp.y - o.y)) arm = ddx > 0 ? 3 : 4; } }   // đang nắm tay: tay phía bạn đưa ra
  const hug = isNpc ? null : hugs.get(o.id);
  if (hug && hug.until > now) {                                 // ôm: quay mặt vào nhau, nghiêng đầu, nhắm mắt cười
    const q = players.get(hug.partner);
    if (q) {
      const dx = q.x - o.x, dy = q.y - o.y, horiz = Math.abs(dx) >= Math.abs(dy);
      dir = horiz ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); tilt = horiz ? (dx > 0 ? 0.2 : -0.2) : 0.14;
      frame = 0; arm = 0; blink = true;
    }
  }
  const bob = isNpc ? (Math.sin(t * 2 + o.x) > 0.6 ? -1 : 0) : 0;
  const sx = Math.round(o.x - 16), sy = Math.round(o.y - 40 + bob);
  const spr = Art.getSprite(o.look, dir, frame, blink, arm);
  if (seated) {                                                 // ngồi: cắt phần chân, vẽ mép ghế phía trước
    ctx.save(); ctx.beginPath(); ctx.rect(sx - 4, sy - 30, 40, 70); ctx.clip(); ctx.drawImage(spr, sx, sy + 6, 32, 48); ctx.restore();
    ctx.fillStyle = '#c28d55'; ctx.fillRect(sx + 1, sy + 36, 30, 3); ctx.fillStyle = '#8f5f33'; ctx.fillRect(sx + 1, sy + 39, 30, 4);
  } else if (tilt) {
    ctx.drawImage(spr, 0, 12, 16, 12, sx, sy + 24, 32, 24);
    ctx.save(); ctx.translate(sx + 16, sy + 24); ctx.rotate(tilt); ctx.drawImage(spr, 0, 0, 16, 12, -16, -24, 32, 24); ctx.restore();
  } else ctx.drawImage(spr, sx, sy, 32, 48);
  if (!seated && isWaterT(tileUnder(o))) {                      // lội nước: nước phủ lên chân + gợn sóng quanh chân
    ctx.fillStyle = 'rgba(120,190,240,.55)'; ctx.fillRect(sx + 4, sy + 40, 24, 8);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(o.x, o.y + 6, 12 + Math.sin(t * 5) * 1.5, 4, 0, 0, 6.3); ctx.stroke();
  }
  label(o.name || '...', Math.round(o.x), Math.round(o.y - 43 + bob + (seated ? 6 : 0)), isNpc ? '#9fe3ff' : (o === me ? '#ffd84a' : '#fff'));
}
function glow(x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`); g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function drawLight(t) {
  syncScreenTex();
  const b = benchParams(), lc = b.white ? [255, 255, 255] : wl2rgb(b.lambda);
  const col = a => `rgba(${lc[0]},${lc[1]},${lc[2]},${a})`;
  const cy = 8.5 * TILE, plate = 31 * TILE, scr = SCREEN.tx * TILE, sy0 = SCREEN.ty * TILE, sy1 = (SCREEN.ty + SCREEN.rows) * TILE;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(26 * TILE - 4, cy, 26, lc, 0.5 + 0.08 * Math.sin(t * 9));                                    // laser phát sáng
  for (const [h, a] of [[26, 0.05], [16, 0.08], [9, 0.12]]) rect(ctx, 26 * TILE, cy - h / 2, 5 * TILE, h, col(a));   // quầng quanh tia
  rect(ctx, 26 * TILE, cy - 2, 5 * TILE, 4, col(0.85 + 0.1 * Math.sin(t * 8)));
  for (let k = 0; k < 5; k++) rect(ctx, 26 * TILE + ((t * 140 + k * 32) % 160), cy - 2, 4, 4, 'rgba(255,255,255,.9)');  // hạt sáng chạy dọc tia
  const s1 = cy - 10, s2 = cy + 10;
  glow(plate + 16, s1, 16, lc, 0.85); glow(plate + 16, s2, 16, lc, 0.85);                          // hai khe
  for (const sy of [s1, s2]) {                                                                      // hai chùm nhiễu xạ
    const gr = ctx.createLinearGradient(plate + 32, 0, scr, 0); gr.addColorStop(0, col(0.22)); gr.addColorStop(1, col(0.05));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(plate + 32, sy); ctx.lineTo(scr, sy0); ctx.lineTo(scr, sy1); ctx.closePath(); ctx.fill();
  }
  glow(scr + 16, (sy0 + sy1) / 2, 150, lc, 0.2);                                                    // quầng quanh màn
  ctx.restore();
  ctx.drawImage(screenTex, scr + 2, sy0);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';                                           // bloom của vân
  ctx.globalAlpha = 0.35; ctx.drawImage(screenTex, scr - 2, sy0 - 2, 32, screenTex.height + 4);
  ctx.globalAlpha = 0.18; ctx.drawImage(screenTex, scr - 8, sy0 - 6, 44, screenTex.height + 12);
  ctx.restore();
  const i = iMM(b.lambda, b.a, b.D);
  label(bench ? 'Thí nghiệm của ' + bench.name : 'Bàn thí nghiệm trống', 35 * TILE, 12.3 * TILE, bench ? '#ffd84a' : '#8f95c8', 9);
  label(b.white ? 'ánh sáng trắng' : `λ=${b.lambda}nm  a=${fmt(b.a, 2)}mm  D=${fmt(b.D, 2)}m  →  i=${fmt(i, 2)}mm`, 35 * TILE, 12.8 * TILE, '#cfd4ea', 8);
}
function drawAmbientWorld(t, x0, y0, x1, y1) {
  const now = performance.now();
  // Ao làng (4x3 ô): sóng lăn tăn + vòng gợn lan rộng
  if (x1 > 1216 && x0 < 1344 && y1 > 512 && y0 < 608) {
    ctx.save(); ctx.beginPath(); ctx.rect(38 * TILE, 16 * TILE, 4 * TILE, 3 * TILE); ctx.clip();
    for (let yy = 516; yy < 608; yy += 9) {
      const off = Math.sin(t * 1.3 + yy * 0.2) * 8;
      for (let xx = 1210; xx < 1344; xx += 40) rect(ctx, Math.round(xx + off + (yy % 18) * 2), yy, 10, 1, 'rgba(210,235,255,.28)');
    }
    RIPPLE_CENTERS.forEach(([cx, cy], k) => {
      const p = (t * 0.42 + k * 0.19) % 1, r = p * 26, a = 0.7 * (1 - p);
      ctx.strokeStyle = `rgba(225,242,255,${a})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.55, 0, 0, 6.3); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.6, r * 0.33, 0, 0, 6.3); ctx.stroke();
    });
    ctx.restore();
  }
  // lấp lánh mặt nước ao
  for (const [tx, ty] of POND) {
    const wx = tx * TILE, wy = ty * TILE; if (wx < x0 - 32 || wx > x1 || wy < y0 - 32 || wy > y1) continue;
    for (let i = 0; i < 2; i++) {
      const a = Math.sin(t * 2 + Art.rnd(tx, ty, 90 + i) * 6.28);
      if (a > 0.7) rect(ctx, wx + 4 + (Art.rnd(tx, ty, 92 + i) * 22 | 0), wy + 4 + (Art.rnd(tx, ty, 94 + i) * 22 | 0), 2, 2, 'rgba(255,255,255,.75)');
    }
  }
  // Suối: các vệt nước chảy theo hướng dòng (xuống ở đoạn đứng, sang phải ở đoạn ngang)
  for (const [tx, ty] of STREAM) {
    const wx = tx * TILE, wy = ty * TILE; if (wx < x0 - 32 || wx > x1 || wy < y0 - 32 || wy > y1) continue;
    const down = ty <= 25;
    for (let k = 0; k < 3; k++) {
      const seed = Art.rnd(tx, ty, 120 + k), pos = (t * 34 + seed * 64 + k * 11) % 32, lat = Math.floor(seed * 22) + 4;
      if (down) rect(ctx, wx + lat, wy + pos, 1, 7, 'rgba(255,255,255,.55)'); else rect(ctx, wx + pos, wy + lat, 7, 1, 'rgba(255,255,255,.55)');
    }
    if (Art.rnd(tx, ty, 130) > 0.6 && Math.sin(t * 3 + tx * 3 + ty) > 0.8) rect(ctx, wx + 8 + (Art.rnd(tx, ty, 131) * 16 | 0), wy + 8 + (Art.rnd(tx, ty, 132) * 16 | 0), 2, 2, 'rgba(255,255,255,.9)');
  }
  // vòng nước khi lội
  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i], p = (now - s.t0) / 700;
    if (p >= 1) { splashes.splice(i, 1); continue; }
    ctx.strokeStyle = `rgba(235,248,255,${0.8 * (1 - p)})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 4 + p * 16, 2 + p * 7, 0, 0, 6.3); ctx.stroke();
    rect(ctx, s.x - 6 - p * 8, s.y - p * 12, 2, 2, `rgba(235,248,255,${0.9 * (1 - p)})`); rect(ctx, s.x + 5 + p * 8, s.y - p * 10, 2, 2, `rgba(235,248,255,${0.9 * (1 - p)})`);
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
  ctx.fillStyle = `rgba(255,244,190,${0.045 * (1 - curNight)})`;   // tia nắng xiên trôi nhẹ (tắt dần khi tối)
  for (let i = 0; i < 4; i++) {
    const bx = (((i * 0.27 + t * 0.01) % 1.3) - 0.15) * w;
    ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + 90, 0); ctx.lineTo(bx - 230, h); ctx.lineTo(bx - 320, h); ctx.closePath(); ctx.fill();
  }
  const warm = ctx.createLinearGradient(0, 0, w, h);
  warm.addColorStop(0, `rgba(255,236,170,${(0.10 + 0.03 * Math.sin(t * 0.5)) * (1 - 0.85 * curNight)})`); warm.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = warm; ctx.fillRect(0, 0, w, h);
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(6,8,26,0)'); vg.addColorStop(1, 'rgba(6,8,26,.38)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  for (const f of FF) {                                           // đom đóm
    const a = (0.45 + 0.55 * Math.sin(f.ph * 2.2)) * (0.5 + 0.9 * curNight);               // đom đóm sáng rực hơn về đêm
    ctx.fillStyle = `rgba(255,240,140,${0.18 * a * (1 + curNight)})`; ctx.fillRect(Math.round(f.x) - 2 - (curNight > 0.4 ? 1 : 0), Math.round(f.y) - 2 - (curNight > 0.4 ? 1 : 0), 5 + (curNight > 0.4 ? 2 : 0), 5 + (curNight > 0.4 ? 2 : 0));
    ctx.fillStyle = `rgba(255,248,190,${0.9 * a})`; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';           // hạt ánh sáng nhiều màu bay lơ lửng
  for (const m of MOTES) {
    const a = 0.35 + 0.35 * Math.sin(m.ph * 1.7), hue = (m.h + t * 12) % 360, x = Math.round(m.x), y = Math.round(m.y);
    ctx.fillStyle = `hsla(${hue},90%,62%,${0.13 * a})`; ctx.fillRect(x - 3, y - 3, 7, 7);
    ctx.fillStyle = `hsla(${hue},95%,80%,${a})`; ctx.fillRect(x, y, 2, 2);
    if (a > 0.6) { ctx.fillRect(x - 2, y, 6, 1); ctx.fillRect(x, y - 2, 1, 6); }
  }
  ctx.restore();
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
let bigBase = null;
function drawBigMap(t) {
  const cv = $('bigmap-cv'), c = cv.getContext('2d'), S = 10;
  if (!bigBase) bigBase = Art.buildMini(S);
  c.imageSmoothingEnabled = false; c.drawImage(bigBase, 0, 0);
  c.font = 'bold 11px monospace'; c.textAlign = 'center'; c.lineJoin = 'round';
  const txt = (s, x, y, col) => { c.lineWidth = 3; c.strokeStyle = '#000'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
  for (const [name, tx, ty] of World.PLACES) txt(name, tx * S, ty * S, '#fff3c0');
  for (const n of NPCS) { const x = n.x / TILE * S, y = n.y / TILE * S; c.fillStyle = '#000'; c.fillRect(x - 4, y - 4, 8, 8); c.fillStyle = '#6fd8ff'; c.fillRect(x - 3, y - 3, 6, 6); txt(n.name, x, y + 14, '#9fe3ff'); }
  const sx = STATION.x / TILE * S, sy = STATION.y / TILE * S;
  c.fillStyle = '#000'; c.fillRect(sx - 6, sy - 6, 12, 12); c.fillStyle = '#ff9ad0'; c.fillRect(sx - 4, sy - 4, 8, 8); txt('BÀN THÍ NGHIỆM', sx, sy + 18, '#ffc0e0');
  const o = objective();
  if (o && Math.floor(t * 2.5) % 2 === 0) { const ox = o.x / TILE * S, oy = o.y / TILE * S; c.fillStyle = '#000'; c.fillRect(ox - 8, oy - 8, 16, 16); c.fillStyle = '#ff4040'; c.fillRect(ox - 6, oy - 6, 12, 12); c.fillStyle = '#fff'; c.fillRect(ox - 2, oy - 2, 4, 4); }
  for (const p of players.values()) {
    if (!p.seen && p !== me) continue; const x = p.x / TILE * S, y = p.y / TILE * S, mine = p === me;
    c.fillStyle = '#000'; c.fillRect(x - (mine ? 6 : 4), y - (mine ? 6 : 4), mine ? 12 : 8, mine ? 12 : 8);
    c.fillStyle = mine ? '#ffd84a' : '#fff'; c.fillRect(x - (mine ? 4 : 3), y - (mine ? 4 : 3), mine ? 8 : 6, mine ? 8 : 6);
    txt(p.name || '', x, y - (mine ? 10 : 8), mine ? '#ffd84a' : '#fff');
  }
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
  camR.x = cx; camR.y = cy;
  const di = dayInfo(); curNight = di.night;

  drawLight(t);
  if (x1 > 1180 && x0 < 1380 && y1 > 500 && y0 < 620) drawPond(t);
  for (const g of GRAINS) if (g.x > x0 - 4 && g.x < x1 + 4 && g.y > y0 - 4 && g.y < y1 + 4) { rect(ctx, g.x, g.y, 1, 1, g.c); rect(ctx, g.x + 2, g.y + 1, 1, 1, '#d9a93a'); }
  for (const [name, tx, ty] of World.PLACES) {
    const px = tx * TILE, py = ty * TILE;
    if (px > x0 - 100 && px < x1 + 100 && py > y0 - 20 && py < y1 + 20) label(name, px, py, /^(NHÀ|LÒ|KHO|QUÁN)/.test(name) ? '#fff0b8' : '#d9ffd0', 9);
  }

  // thực thể sắp theo y: cây, NPC, người chơi
  const ents = [];
  for (const tr of TREES) if (tr.x > x0 - 40 && tr.x < x1 + 8 && tr.y > y0 - 56 && tr.y < y1 + 8) ents.push({ y: tr.sortY, f: () => ctx.drawImage(Art.TREE_SPRITES[tr.v], tr.x, tr.y) });
  for (const L of World.LANTERNS) if (L.x > x0 - 20 && L.x < x1 + 20 && L.y > y0 - 10 && L.y < y1 + 50) ents.push({ y: L.y, f: () => ctx.drawImage(di.night > 0.25 ? Art.LANTERN_ON : Art.LANTERN_OFF, Math.round(L.x - 8), Math.round(L.y - 40)) });
  for (const a of animals) if (a.x > x0 - 30 && a.x < x1 + 30 && a.y > y0 - 30 && a.y < y1 + 40) ents.push({ y: a.y + (a.k === 'duck' ? 2 : 0), f: () => drawAnimal(a, t) });
  const sn = stageNpc();
  for (const n of NPCS) ents.push({ y: n.y + 8, f: () => {
    drawActor(n, t, true);
    if (quest && !quest.finished && sn && sn.id === n.id) {
      const mark = !quest.accepted ? '!' : (quest.observed ? '?' : '');
      if (mark) label(mark, n.x, n.y - 56 - Math.abs(Math.sin(t * 5)) * 4, '#ffd84a', 16);
    }
  } });
  for (const o of players.values()) if (o.seen || o === me) ents.push({ y: o.y + 8, f: () => drawActor(o, t, false) });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.f());
  drawHolds(t);

  const now = performance.now();
  drawHearts(now);
  for (const o of players.values()) {                               // emote + chat bong bóng trên đầu
    const em = o.emote && o.emote.until > now ? o.emote : null;
    if (em) drawEmote(em.e, Math.round(o.x), Math.round(o.y - 58), t);
    const b = bubbles.get(o.id);
    if (b) { if (b.until < now) bubbles.delete(o.id); else drawBubble(b.text, Math.round(o.x), Math.round(o.y - (em ? 84 : 52))); }
  }
  for (let i = floaters.length - 1; i >= 0; i--) {                  // "+điểm" bay lên
    const f = floaters[i], p = (now - f.t0) / 1400; if (p >= 1) { floaters.splice(i, 1); continue; }
    ctx.globalAlpha = 1 - p * p; label(f.text, Math.round(f.x), Math.round(f.y - p * 30), '#ffd84a', 14); ctx.globalAlpha = 1;
  }
  if (me) drawArrow(t);
  drawAmbientWorld(t, x0, y0, x1, y1);
  drawNightLayer(t, di);
  drawScreenFx(t);
}

let last = performance.now(), lastClock = 0;
initAnimals();
/* Cổng kiểm thử: chỉ bật khi mở trang với ?debug=1 */
if (/[?&]debug=1/.test(location.search)) window.__yg = { animals, players, hearts, holds, bubbles, camR, get scale() { return scale; }, get me() { return me; }, get mySeat() { return mySeat; }, get heldBy() { return heldBy; }, get holding() { return holding; }, get frozenUntil() { return frozenUntil; }, Player, Art };
let frameErrAt = 0;
function frame(now) {
  requestAnimationFrame(frame);                                   // lên lịch trước: một lỗi lẻ không bao giờ làm đứng cả game
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try {
  update(dt); render(now / 1000);
  if (now - lastClock > 500) { lastClock = now; const di = dayInfo(), hh = Math.floor(di.h), mm = Math.floor((di.h - hh) * 60); $('clock').textContent = `Giờ ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${di.label}`; }
  if (me) drawMini(now / 1000);
  if (modal === 'bigmap') drawBigMap(now / 1000);
  } catch (err) { if (now - frameErrAt > 5000) { frameErrAt = now; console.error('[frame]', err); } ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
}
requestAnimationFrame(frame);
})();

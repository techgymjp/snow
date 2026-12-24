// 描画。フィルターや影ぼかしは使わず、画面内のものだけを描く。
(function (root) {
  const P = root.Phys, TAU = Math.PI * 2, INK = '#17324a', RED = '#e2383f';
  const THEME = [
    { sky: ['#2f8fd6', '#c9ecfb'], far: '#9fd0ee', near: '#7fb9df', tree: '#3f8f86', earth: '#4d7fa8', deep: '#3a668c', snow: '#ffffff', shade: '#cfe5f5', main: '#2f8fd6' },
    { sky: ['#1f9fa8', '#d3f5ee'], far: '#a4dedd', near: '#79c5c9', tree: '#4aa39f', earth: '#3f8494', deep: '#2f6a7b', snow: '#ffffff', shade: '#c9eaec', main: '#1b8790' },
    { sky: ['#e8605f', '#ffd9a8'], far: '#f3a78f', near: '#d97f85', tree: '#b5637a', earth: '#8a4d72', deep: '#6d3a5e', snow: '#fff8f1', shade: '#f7d3c6', main: '#cf4a50' },
    { sky: ['#1d2a5c', '#6f6cb8'], far: '#4b5299', near: '#39417f', tree: '#2c356e', earth: '#2c3568', deep: '#222a55', snow: '#eef1ff', shade: '#b7bfe8', main: '#39417f' },
    { sky: ['#0d3b48', '#46b89a'], far: '#2f8f86', near: '#226f6c', tree: '#164f53', earth: '#1c4759', deep: '#153745', snow: '#f4fffc', shade: '#b3e2d8', main: '#1c7a72' },
    { sky: ['#7b3f9a', '#f9bcd2'], far: '#cf95c4', near: '#a86bad', tree: '#7c488c', earth: '#5b3877', deep: '#472a60', snow: '#fff7fd', shade: '#ecd0e8', main: '#86459c' }
  ];
  const rnd = s => { s = Math.sin(s * 127.1) * 43758.5453; return s - Math.floor(s); };

  // 背景の山並みは1枚の絵にして使い回す
  let bgCache = null;
  function background(W, H, th, stage) {
    if (bgCache && bgCache.W === W && bgCache.H === H && bgCache.stage === stage) return bgCache;
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const sky = mk(8, 128), s = sky.getContext('2d'), g = s.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, th.sky[0]); g.addColorStop(0.8, th.sky[1]); s.fillStyle = g; s.fillRect(0, 0, 8, 128);
    const layers = [0, 1].map(k => {
      const w = 960, h = 300, c = mk(w, h), x = c.getContext('2d');
      x.fillStyle = k ? th.near : th.far; x.beginPath(); x.moveTo(0, h);
      for (let i = 0; i <= w; i += 6) {
        const a = i / w * TAU;
        x.lineTo(i, k ? 150 + Math.sin(a * 2 + 1) * 26 + Math.sin(a * 5) * 12 : 90 + Math.abs(Math.sin(a * (stage === 2 ? 3 : 1.5))) * -60 + Math.sin(a * 4) * 16);
      }
      x.lineTo(w, h); x.fill();
      if (k) for (let i = 0; i < 26; i++) {
        const tx = 20 + rnd(i + stage * 50) * (w - 40), a = tx / w * TAU, y = 156 + Math.sin(a * 2 + 1) * 26 + Math.sin(a * 5) * 12, s2 = 0.35 + rnd(i + 9) * 0.35;
        if (stage === 5 && i % 4 === 0) tower(x, tx, y + 6, 0.8 + rnd(i) * 0.5); else if (stage === 3 && i % 3 === 0) hut(x, tx, y, 34, 24, '#262f63', '#aab2e0', true); else pine(x, tx, y, s2, th.tree, th.far);
      }
      return c;
    });
    return bgCache = { W, H, stage, sky, layers };
  }
  function pine(c, x, y, s, col, snow) {
    c.fillStyle = col;
    for (let i = 0; i < 3; i++) {
      const w = (38 - i * 9) * s, b = y - (12 + i * 34) * s;
      c.beginPath(); c.moveTo(x - w, b); c.quadraticCurveTo(x, b + 8 * s, x + w, b); c.lineTo(x, b - 56 * s); c.fill();
    }
    c.fillRect(x - 5 * s, y - 14 * s, 10 * s, 18 * s);
    c.fillStyle = snow;
    c.beginPath(); c.moveTo(x, y - 136 * s); c.lineTo(x + 10 * s, y - 108 * s); c.quadraticCurveTo(x, y - 114 * s, x - 10 * s, y - 108 * s); c.fill();
  }
  function hut(c, x, y, w, h, wall, roof, lit) {
    c.fillStyle = wall; c.fillRect(x - w / 2, y - h, w, h);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - w * 0.65, y - h); c.lineTo(x, y - h * 1.9); c.lineTo(x + w * 0.65, y - h); c.fill();
    if (lit) { c.fillStyle = '#ffd98a'; c.fillRect(x - 5, y - h * 0.7, 10, 9); }
  }

  function tower(c, x, y, s) {
    c.fillStyle = '#8d5599'; c.fillRect(x - 13 * s, y - 74 * s, 26 * s, 76 * s);
    for (const d of [-13, -4, 5]) c.fillRect(x + d * s, y - 82 * s, 8 * s, 10 * s);
    c.fillStyle = '#f6d9ec'; c.beginPath(); c.moveTo(x - 10 * s, y - 80 * s); c.lineTo(x, y - 112 * s); c.lineTo(x + 10 * s, y - 80 * s); c.fill();
    c.fillStyle = '#ffd98a'; c.fillRect(x - 3 * s, y - 56 * s, 6 * s, 11 * s);
  }

  function ballPath(c, b, r) {
    const n = b.shape.length, p = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (b.rot || 0), q = r * b.shape[i]; p.push([Math.cos(a) * q, Math.sin(a) * q]); }
    c.beginPath(); c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2);
    for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); }
    c.closePath();
  }
  function snowball(c, x, y, b, r, hot) {
    c.save(); c.translate(x, y); ballPath(c, b, r);
    c.fillStyle = '#a9cbe6'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); c.clip();
    c.fillStyle = hot ? '#ffe3d2' : '#fff'; c.beginPath(); c.arc(-r * 0.2, -r * 0.24, r * 0.95, 0, TAU); c.fill();
    c.fillStyle = '#c3dcee'; c.rotate(b.rot || 0);
    for (const [a, d, s] of [[0.4, 0.55, 0.14], [2.2, 0.5, 0.18], [4.1, 0.6, 0.12], [5.3, 0.25, 0.1]]) { c.beginPath(); c.arc(Math.cos(a) * r * d, Math.sin(a) * r * d, r * s, 0, TAU); c.fill(); }
    c.restore();
  }

  const clamp = t => Math.max(0, Math.min(1, t)), out = t => 1 - (1 - t) * (1 - t);
  const BR = 42;
  function bucket(c, x, y, s, a) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    c.fillStyle = RED; c.strokeStyle = INK; c.lineWidth = 2.5 / s;
    c.beginPath(); c.moveTo(-15, 0); c.lineTo(-11, -24); c.lineTo(11, -24); c.lineTo(15, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#a82330'; c.beginPath(); c.moveTo(4, 0); c.lineTo(3, -24); c.lineTo(11, -24); c.lineTo(15, 0); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-14, -8, 28, 5); c.restore();
  }
  // T: ゴールからの秒数 (負なら頭を待っている)。頭→鼻→帽子→手をふる
  function snowman(c, x, y, T, ball, now, from) {
    const cy = y - BR + 5, wave = T > 2.3, sway = wave ? Math.sin(now * 7) * 0.05 : 0;
    const hop = wave ? Math.abs(Math.sin(now * 7)) * 7 : 0;
    c.save(); c.translate(x, y - hop); c.rotate(sway); c.translate(-x, -y);
    c.lineCap = 'round'; c.strokeStyle = '#6a4632'; c.lineWidth = 5;
    const arm = (d, a) => {
      const sx = x + d * (BR - 5), sy = cy - 8, ex = sx + d * Math.cos(a) * 36, ey = sy - Math.sin(a) * 36;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.moveTo(sx + (ex - sx) * 0.7, sy + (ey - sy) * 0.7); c.lineTo(ex + d * 2, ey - 13 * (a > 0.6 ? -0.3 : 1)); c.stroke();
      return [ex, ey];
    };
    const la = wave ? 0.9 + Math.sin(now * 13) * 0.4 : 0.55 + Math.sin(now * 2) * 0.08, ra = wave ? 0.9 - Math.sin(now * 13) * 0.4 : 0.5;
    const L = arm(-1, la); arm(1, ra);
    c.fillStyle = '#a9cbe6'; c.strokeStyle = INK; c.lineWidth = 2.5;
    c.beginPath(); c.arc(x, cy, BR, 0, TAU); c.fill(); c.stroke();
    c.save(); c.clip(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 9, cy - 10, BR * 0.97, 0, TAU); c.fill(); c.restore();
    c.fillStyle = INK; for (const k of [-4, 11, 26]) { c.beginPath(); c.arc(x + 1, cy + k, 3.4, 0, TAU); c.fill(); }

    const hr = ball ? Math.max(15, Math.min(36, ball.r)) : 0, hx = x, hy = cy - BR - hr * 0.62 + 4;
    if (ball) {
      const t = clamp(T / 0.6), px = from.x + (hx - from.x) * t, py = from.y + (hy - from.y) * t - Math.sin(t * Math.PI) * 70;
      const sq = T > 0.6 && T < 0.95 ? Math.sin((T - 0.6) / 0.35 * Math.PI) * 0.16 : 0;
      c.save(); c.translate(t < 1 ? px : hx, (t < 1 ? py : hy) + hr * sq); c.scale(1 + sq, 1 - sq);
      snowball(c, 0, 0, { shape: ball.shape, rot: ball.rot + (1 - t) * -5 }, hr);
      if (T > 0.8) {
        const f = hr / 22, blink = now % 3 < 0.12 ? 0.15 : 1; c.fillStyle = INK;
        for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * 7.5 * f, -4 * f, 2.6 * f, 3.2 * f * blink, 0, 0, TAU); c.fill(); }
        c.strokeStyle = INK; c.lineWidth = 2 * f; c.beginPath(); c.arc(0, 4 * f, 7 * f, 0.5, Math.PI - 0.5); c.stroke();
        if (wave) { c.fillStyle = '#f7a3a0'; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * 13 * f, 3 * f, 3 * f, 0, TAU); c.fill(); } }
      }
      if (T > 1) {                          // ニンジンが飛んできて鼻になる
        const k = out(clamp((T - 1) / 0.45)), f = hr / 22;
        c.save(); c.translate((1 - k) * 240, f + (1 - k) * -120); c.rotate((1 - k) * 9);
        c.fillStyle = '#f28a1e'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -3.6 * f); c.lineTo(18 * f, 1.5 * f); c.lineTo(0, 4 * f); c.closePath(); c.fill(); c.stroke(); c.restore();
      }
      c.restore();
    }
    c.fillStyle = RED; c.strokeStyle = INK; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(x + 10, cy - BR + 8, 12, 32, 4); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - 25, cy - BR + 3); c.quadraticCurveTo(x, cy - BR + 13, x + 25, cy - BR + 3); c.lineTo(x + 26, cy - BR + 13); c.quadraticCurveTo(x, cy - BR + 25, x - 26, cy - BR + 13); c.closePath(); c.fill(); c.stroke();
    // 帽子は手に持って待ち、最後にポンと乗る
    const hs = ball ? hr / 21 : 1;
    if (T < 1.6) bucket(c, L[0] - 2, L[1] + 3, 0.9, 0.3);
    else {
      const k = clamp((T - 1.6) / 0.4), e = k * k, tx = hx, ty = hy - hr * 0.62;
      const sx = L[0], sy = L[1] - 90;
      if (T < 1.75) bucket(c, sx, L[1] - out((T - 1.6) / 0.15) * 90, 1, 0.3);
      else { const q = clamp((T - 1.75) / 0.3); bucket(c, sx + (tx - sx) * q, sy - Math.sin(q * Math.PI) * 40 + (ty - sy) * q * q, hs, (1 - q) * 6 - 0.08 * e); }
    }
    c.restore();
    if (!ball) {                            // 「頭がほしいな」
      const bx = x - 78, by = y - 172 + Math.sin(now * 2.4) * 4;
      c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.roundRect(bx, by, 78, 58, 18); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(bx + 50, by + 56); c.lineTo(bx + 66, by + 74); c.lineTo(bx + 66, by + 56); c.fill(); c.beginPath(); c.moveTo(bx + 50, by + 58); c.lineTo(bx + 66, by + 74); c.lineTo(bx + 66, by + 57); c.stroke();
      c.setLineDash([5, 5]); c.beginPath(); c.arc(bx + 39, by + 29, 18, 0, TAU); c.stroke(); c.setLineDash([]);
      c.fillStyle = INK; for (const d of [-6, 6]) { c.beginPath(); c.arc(bx + 39 + d, by + 26, 2.4, 0, TAU); c.fill(); }
    }
  }

  function gapMark(c, w, x, y, gap, now) {   // 今の大きさで通れるかを輪の色で示す
    const ok = w.ball.r * 2 < gap - 1;
    c.strokeStyle = ok ? '#18a56b' : RED; c.lineWidth = 4; c.setLineDash([8, 6]); c.lineDashOffset = -now * 12;
    c.beginPath(); c.arc(x, y - gap / 2, gap / 2 - 3, 0, TAU); c.stroke(); c.setLineDash([]);
    if (!ok) { const q = gap * 0.2; c.beginPath(); c.moveTo(x - q, y - gap / 2 - q); c.lineTo(x + q, y - gap / 2 + q); c.moveTo(x + q, y - gap / 2 - q); c.lineTo(x - q, y - gap / 2 + q); c.stroke(); }
  }

  function gadgetBack(c, w, o, now, th) {
    if (o.t === 'tree') {
      c.fillStyle = '#6a4632'; c.fillRect(o.x - 7, o.gy - 120, 14, 124);
      const s = 1.35; c.save(); c.translate(0, -84); pine(c, o.x, o.gy, s, '#1f6b5c', '#fff'); c.restore();
    } else if (o.t === 'house') {
      c.fillStyle = '#4a2f3f'; c.fillRect(o.x + 6, o.gy - o.gap - 2, o.w - 12, o.gap + 4);
    } else if (o.t === 'mill') {
      const mx = o.ax > 0 ? o.x - 50 : o.x + o.w + 50, my = P.heightAt(w.course, mx) + 6, d = Math.sign(o.ax);
      c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(mx - 26, my); c.lineTo(mx - 15, my - 120); c.lineTo(mx + 15, my - 120); c.lineTo(mx + 26, my); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = RED; c.beginPath(); c.moveTo(mx - 21, my - 118); c.quadraticCurveTo(mx, my - 158, mx + 21, my - 118); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.roundRect(mx - 8, my - 26, 16, 26, 8); c.fill();
      c.save(); c.translate(mx, my - 122); c.rotate(now * 3 * d);
      for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.fillStyle = '#ffe6a6'; c.beginPath(); c.rect(2, -7, 62, 15); c.fill(); c.stroke(); }
      c.restore();
      c.strokeStyle = '#ffffffcc'; c.lineWidth = 3;
      for (let i = 0; i < 9; i++) {
        const u = (rnd(i) + now * 0.55) % 1, wx = d > 0 ? o.x + u * o.w : o.x + o.w - u * o.w, wy = o.y - 40 - rnd(i + 40) * (o.h - 60) + u * o.ay * 0.2, l = 34 * Math.sin(u * Math.PI);
        c.beginPath(); c.moveTo(wx - l * d, wy); c.quadraticCurveTo(wx, wy - 6, wx + l * d, wy); c.stroke();
      }
    }
  }
  function gadget(c, w, o, now, th) {
    c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';
    if (o.t === 'rock') {
      const r = o.r, p = [];
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, q = r * (0.96 + 0.08 * rnd(i + o.x)); p.push([o.x + Math.cos(a) * q, o.y + Math.sin(a) * q]); }
      c.fillStyle = '#7d8799'; c.beginPath(); p.forEach(q => c.lineTo(q[0], q[1])); c.closePath(); c.fill(); c.stroke();
      c.save(); c.clip(); c.fillStyle = '#5f687b'; c.beginPath(); c.arc(o.x + r * 0.7, o.y + r * 0.6, r, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(o.x - 3, o.y - r * 0.98, r * 0.85, r * 0.34, 0, 0, TAU); c.fill(); c.restore();
    } else if (o.t === 'ice') {
      if (o.gap) gapMark(c, w, o.x + 17, o.gy, o.gap, now);
      if (o.dead) return;
      c.fillStyle = '#9fe2f5'; c.fillRect(o.x, o.y, o.w, o.h); c.strokeRect(o.x, o.y, o.w, o.h);
      c.fillStyle = '#e4fbff'; c.beginPath(); c.moveTo(o.x + 5, o.y + 20); c.lineTo(o.x + 20, o.y + 5); c.lineTo(o.x + 27, o.y + 5); c.lineTo(o.x + 5, o.y + 27); c.fill();
    } else if (o.t === 'house') {
      const { x, y, w: W, h, gap } = o;
      c.fillStyle = '#c96f4a'; c.fillRect(x, y, W, h); c.fillStyle = '#a95637'; c.fillRect(x + W * 0.7, y, W * 0.3, h); c.strokeRect(x, y, W, h);
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - 10, y - 12, W + 20, 18, 9); c.fill(); c.stroke();
      const n = Math.max(1, Math.floor(h / 65));
      for (let j = 0; j < n; j++) for (const k of [0.27, 0.73]) {
        const wx = x + W * k - 13, wy = y + 20 + j * 62; c.fillStyle = '#ffe08a'; c.fillRect(wx, wy, 26, 28); c.strokeRect(wx, wy, 26, 28);
        c.beginPath(); c.moveTo(wx + 13, wy); c.lineTo(wx + 13, wy + 28); c.moveTo(wx, wy + 14); c.lineTo(wx + 26, wy + 14); c.stroke();
      }
      c.fillStyle = '#8a4a35'; c.fillRect(x, y + h - 8, W, 8); c.strokeRect(x, y + h - 8, W, 8);
      gapMark(c, w, x - gap / 2 - 6, o.gy, gap, now);
    } else if (o.t === 'log') {
      c.fillStyle = '#a36a42'; c.beginPath(); c.roundRect(o.x, o.y, o.w, o.h, 5); c.fill(); c.stroke();
      c.lineWidth = 1.5; for (let i = 22; i < o.w; i += 22) { c.beginPath(); c.moveTo(o.x + i, o.y); c.lineTo(o.x + i, o.y + o.h); c.stroke(); }
      c.fillStyle = '#7b4b2e'; for (const k of [0.12, 0.5, 0.88]) c.fillRect(o.x + o.w * k - 6, o.y + o.h, 12, 60);
    } else if (o.t === 'bumper') {
      const k = Math.max(0, 1 - (w.clock - o.hit) * 4), r = o.r * (1 + k * 0.25);
      if (o.gy - o.y > o.r) { c.fillStyle = '#6a4632'; c.fillRect(o.x - 5, o.y, 10, o.gy - o.y + 4); }
      c.fillStyle = RED; c.beginPath(); c.arc(o.x, o.y, r, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(o.x, o.y); c.arc(o.x, o.y, r - 2, i * TAU / 4, i * TAU / 4 + TAU / 8); c.fill(); }
      c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(o.x, o.y, r * 0.42, 0, TAU); c.fill(); c.stroke();
    } else if (o.t === 'seesaw') {
      const t = clamp((w.clock - o.hit) * 6) * clamp(2 - (w.clock - o.hit)), a = -0.2 + 0.4 * t;
      c.fillStyle = '#6a4632'; c.beginPath(); c.moveTo(o.x - 15, o.y + 2); c.lineTo(o.x, o.y - 18); c.lineTo(o.x + 15, o.y + 2); c.fill(); c.stroke();
      c.save(); c.translate(o.x, o.y - 18); c.rotate(a);
      c.fillStyle = '#ffd34d'; c.beginPath(); c.roundRect(-72, -5, 144, 10, 5); c.fill(); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.ellipse(54, -22, 13, 18, 0, 0, TAU); c.fill();      // ペンギン
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(51, -19, 8, 13, 0, 0, TAU); c.fill();
      c.fillStyle = INK; c.beginPath(); c.arc(50, -31, 1.8, 0, TAU); c.fill(); c.fillStyle = '#f28a1e'; c.beginPath(); c.moveTo(46, -29); c.lineTo(36, -26); c.lineTo(46, -24); c.fill();
      c.restore();
    } else if (o.t === 'cannon') {
      const e = w.clock - o.hit, k = e >= 0 && e < 0.3 ? 1 - e / 0.3 : 0;
      c.save(); c.translate(o.x, o.y - 24); c.rotate(Math.atan2(o.vy, o.vx)); c.translate(-k * 12, 0);
      c.fillStyle = '#4a5470'; c.beginPath(); c.roundRect(-26, -21, 74, 42, 14); c.fill(); c.stroke();
      c.fillStyle = '#6f7b9b'; c.fillRect(-14, -14, 54, 9); c.fillStyle = RED; c.beginPath(); c.roundRect(38, -26, 14, 52, 5); c.fill(); c.stroke(); c.restore();
      c.fillStyle = '#a36a42'; c.beginPath(); c.arc(o.x, o.y - 14, 16, 0, TAU); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(o.x, o.y - 14, 4, 0, TAU); c.fill();
    } else if (o.t === 'warp') {
      const ok = w.ball.r < o.r - 1, col = ok ? '#7dffcf' : RED;
      for (const [x, y, main] of [[o.x, o.y, 1], [o.tx, o.ty, 0]]) {
        c.fillStyle = '#0c2f3acc'; c.beginPath(); c.arc(x, y, o.r, 0, TAU); c.fill();
        c.lineCap = 'round'; c.strokeStyle = main ? col : '#ffd34d'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, o.r, 0, TAU); c.stroke();
        c.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = now * 4 * (main ? 1 : -1) + i * TAU / 3; c.beginPath(); c.arc(x, y, o.r * 0.6, a, a + 1.2); c.stroke(); }
      }
    } else if (o.t === 'spring') {
      const e = w.clock - o.hit, k = e < 0.6 && e >= 0 ? 1 + Math.sin(e * 26) * (0.6 - e) * 1.8 : 1, h = 20 * k;
      c.strokeStyle = INK; c.lineWidth = 7; const z = () => { c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(o.x + (i % 2 ? 14 : -14), o.y - h * i / 6); c.stroke(); };
      z(); c.strokeStyle = '#cfd8e3'; c.lineWidth = 3; z();
      c.strokeStyle = INK; c.lineWidth = 2.5; c.fillStyle = RED; c.beginPath(); c.roundRect(o.x - 30, o.y - h - 9, 60, 10, 5); c.fill(); c.stroke();
    } else if (o.t === 'fire') {
      c.strokeStyle = '#6a4632'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(o.x - 20, o.y - 2); c.lineTo(o.x + 18, o.y - 11); c.moveTo(o.x + 20, o.y - 2); c.lineTo(o.x - 18, o.y - 11); c.stroke();
      for (const [col, s] of [['#e2383f', 1], ['#ff9b2e', 0.7], ['#ffe08a', 0.4]]) {
        const f = Math.sin(now * 11 + s * 5) * 4;
        c.fillStyle = col; c.beginPath(); c.moveTo(o.x - 19 * s, o.y - 12); c.quadraticCurveTo(o.x - 22 * s, o.y - 38 * s, o.x + f, o.y - 12 - 56 * s); c.quadraticCurveTo(o.x + 24 * s, o.y - 34 * s, o.x + 19 * s, o.y - 12); c.fill();
      }
    }
  }

  function terrain(c, w, th, x0, x1, bottom, now) {
    const { pts, len } = w.course;
    let a = P.segAt(w.course, Math.max(0, x0)), b = a;
    while (b < pts.length - 1 && pts[b].x < x1) b++;
    // 池は先に水を描く
    for (let i = a; i < b; i++) if (pts[i].m === 'a') {
      const p = pts[i], q = pts[i + 1];
      c.fillStyle = '#176c9c'; c.fillRect(p.x, p.y - 8, q.x - p.x, bottom - p.y + 8);
      c.fillStyle = '#57c3e6'; c.beginPath(); c.moveTo(p.x, p.y + 8);
      for (let x = p.x; x <= q.x; x += 20) c.lineTo(x, p.y - 8 + Math.sin(x * 0.05 + now * 2) * 3);
      c.lineTo(q.x, p.y + 8); c.fill();
    }
    c.fillStyle = th.earth; c.beginPath(); c.moveTo(pts[a].x, bottom);
    for (let i = a; i < b; i++) {
      const p = pts[i], q = pts[i + 1], drop = p.m === 'a' || p.m === 'v' ? 2000 : 0;
      c.lineTo(p.x, p.y + drop); c.lineTo(q.x, q.y + drop);
    }
    c.lineTo(pts[b].x, bottom); c.fill();
    const run = (mats, off, width, col) => {
      c.strokeStyle = col; c.lineWidth = width; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath();
      let on = false;
      for (let i = a; i < b; i++) {
        const p = pts[i], q = pts[i + 1];
        if (!mats.includes(p.m) || Math.abs(q.y - p.y) > (q.x - p.x) * 3) { on = false; continue; }
        if (!on) c.moveTo(p.x, p.y + off); c.lineTo(q.x, q.y + off); on = true;
      }
      c.stroke();
    };
    run('siwd', 34, 30, th.deep);
    run('sd', 11, 22, th.shade); run('sd', 6, 12, th.snow);
    run('i', 11, 22, '#7fd3ec'); run('i', 3, 6, '#e6fbff');
    run('w', 8, 16, INK); run('w', 8, 11, '#ffb43a');
    // ジャンプ台の矢印
    c.strokeStyle = RED; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = a; i < b; i += 1) if (pts[i].m === 'w' && i % 3 === 0) {
      const p = pts[i], q = pts[i + 1], an = Math.atan2(q.y - p.y, q.x - p.x), g = (now * 2) % 1;
      c.save(); c.translate(p.x + (q.x - p.x) * g, p.y + (q.y - p.y) * g - 11); c.rotate(an); c.beginPath(); c.moveTo(-4, -5); c.lineTo(3, 0); c.lineTo(-4, 5); c.stroke(); c.restore();
    }
    // 雪の山は、通ると減っていく / 通った跡は少しへこんだ色になる
    const CE = P.CELL, i0 = Math.max(0, Math.floor(x0 / CE)), i1 = Math.min(w.snow.length - 2, Math.ceil(x1 / CE));
    c.fillStyle = th.snow; let open = -1;
    for (let i = i0; i <= i1; i++) {
      const x = i * CE, m = pts[P.segAt(w.course, x + 1)].m;
      if (m === 'd') { const h = (13 + 9 * Math.abs(Math.sin(x * 0.045))) * w.snow[i]; if (h > 1) { c.beginPath(); c.arc(x + 4, P.heightAt(w.course, x + 4) + 2, h, Math.PI, TAU); c.fill(); } }
    }
    c.strokeStyle = th.shade; c.lineWidth = 5; c.lineCap = 'butt'; c.beginPath();
    for (let i = i0; i <= i1 + 1; i++) {
      const eaten = i <= i1 && w.snow[i] < 0.5 && 'sd'.includes(pts[P.segAt(w.course, i * CE + 1)].m);
      if (eaten) { const x = i * CE; if (open < 0) c.moveTo(x, P.heightAt(w.course, x) + 2); c.lineTo(x + CE, P.heightAt(w.course, x + CE) + 2); open = i; } else open = -1;
    }
    c.stroke();
  }

  function scene(c, V, w, S) {
    const { W, H, dpr } = V, { cam, now, parts, stage } = S, th = THEME[stage], bg = background(W, H, th, stage), z = cam.z;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.drawImage(bg.sky, 0, 0, W, H);
    if (stage === 4) for (const [col, y, h, f] of [['#7dffcf55', 0.16, 0.16, 1], ['#b9a3ff44', 0.27, 0.12, 1.6]]) {
      c.fillStyle = col; c.beginPath();                          // オーロラ
      for (let i = 0; i <= 16; i++) c.lineTo(W * i / 16, H * (y + Math.sin(i * 0.5 * f + now * 0.4) * 0.04));
      for (let i = 16; i >= 0; i--) c.lineTo(W * i / 16, H * (y + h + Math.sin(i * 0.5 * f + now * 0.4 + 0.7) * 0.05));
      c.fill();
    }
    if (stage === 3 || stage === 4) { c.fillStyle = '#fff'; for (let i = 0; i < 34; i++) c.fillRect(rnd(i) * W, rnd(i + 60) * H * 0.55, 2, 2); }
    if (stage !== 3 && stage !== 4) { c.fillStyle = stage === 2 ? '#fff0c4' : '#fffbe2'; c.beginPath(); c.arc(W * 0.78, H * 0.22, 34, 0, TAU); c.fill(); }
    bg.layers.forEach((im, k) => {
      const s = 1.2, iw = im.width * s, off = -((cam.x * (k ? 0.22 : 0.1)) % iw), y = H * (k ? 0.42 : 0.32) - Math.max(-60, Math.min(60, cam.y * 0.06));
      for (let x = off - iw; x < W; x += iw) c.drawImage(im, x, y, iw + 1, im.height * s);
      c.fillStyle = k ? th.near : th.far; c.fillRect(0, y + im.height * s - 1, W, H);
    });
    c.translate(W * cam.ax, H * cam.ay); c.scale(z, z); c.translate(-cam.x, -cam.y);
    const x0 = cam.x - W * cam.ax / z - 60, x1 = cam.x + W * (1 - cam.ax) / z + 60, bottom = cam.y + H * (1 - cam.ay) / z + 20;
    const vis = w.obs.filter(o => o.x + (o.w || 0) + 180 > x0 && o.x - 180 < x1 || o.tx > x0 - 40 && o.tx < x1 + 40);
    for (const o of vis) gadgetBack(c, w, o, now, th);
    terrain(c, w, th, x0, x1, bottom, now);
    for (const o of vis) gadget(c, w, o, now, th);
    for (const k of w.coins) if (!k.got && k.x > x0 && k.x < x1) {
      const s = Math.abs(Math.cos(now * 3 + k.x * 0.01)) * 0.8 + 0.2;
      c.fillStyle = '#ffc928'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.ellipse(k.x, k.y, 12 * s, 12, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#fff3b8'; c.fillRect(k.x - 2 * s, k.y - 6, 4 * s, 12);
    }
    const done = w.state === 'goal', gy = P.heightAt(w.course, w.goal.x);
    snowman(c, w.goal.x, gy, done ? S.T : -1, done ? w.ball : null, now, w.ball);
    if (!done && !(w.state === 'lost' && w.why !== 'limit')) {
      const b = w.ball;
      for (let i = 0; i < S.trail.length; i++) { const q = S.trail[i]; c.globalAlpha = i / S.trail.length * 0.5; c.fillStyle = '#fff'; c.beginPath(); c.arc(q[0], q[1], q[2] * i / S.trail.length, 0, TAU); c.fill(); }
      c.globalAlpha = 1;
      snowball(c, b.x, b.y, b, b.r, w.clock - (b.hot || -9) < 0.2);
    }
    if (S.aim) aim(c, w, S.aim);
    for (const p of parts) { c.globalAlpha = Math.min(1, p.l * 2.5); c.fillStyle = p.c; c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
    c.globalAlpha = 1;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#ffffffcc';
    for (let i = 0; i < V.flakes; i++) { const s = 2 + rnd(i) * 3; c.beginPath(); c.arc((((rnd(i + 7) * W + Math.sin(now + i) * 20 - cam.x * 0.3) % W) + W) % W, (rnd(i + 3) * H + now * (20 + s * 9)) % H, s, 0, TAU); c.fill(); }
  }
  // 予測は打ち出し直後だけ。その先はお楽しみ
  function aim(c, w, a) {
    const b = w.ball, v = P.maxSpeed(b) * (1 - 0.42 * Math.max(0, -Math.sin(a.ang))) * a.pow, vx = Math.cos(a.ang) * v, vy = Math.sin(a.ang) * v;
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2;
    for (let i = 1; i <= 7; i++) { const t = i * 0.06; c.beginPath(); c.arc(b.x + vx * t, b.y + vy * t + 0.5 * P.G * t * t, 6 - i * 0.5, 0, TAU); c.fill(); c.stroke(); }
    const l = b.r + 16 + a.pow * 60;
    c.strokeStyle = INK; c.lineWidth = 11; c.lineCap = 'round'; const line = () => { c.beginPath(); c.moveTo(b.x - Math.cos(a.ang) * (b.r + 8), b.y - Math.sin(a.ang) * (b.r + 8)); c.lineTo(b.x - Math.cos(a.ang) * l, b.y - Math.sin(a.ang) * l); c.stroke(); };
    line(); c.strokeStyle = a.pow > 0.8 ? RED : a.pow > 0.4 ? '#ffb43a' : '#7fd3ec'; c.lineWidth = 6; line();
  }
  // コース全体図
  function minimap(c, V, w, top) {
    const m = 16, W = Math.min(V.W - m * 2, 520), h = 20, { pts, len } = w.course;
    if (!w.mini) { let lo = 1e9, hi = -1e9; for (const p of pts) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); } w.mini = { lo, k: h / Math.max(260, hi - lo) }; }
    const X = x => m + x / len * W, Y = y => top + Math.max(0, Math.min(h, (y - w.mini.lo) * w.mini.k));   // 必ず上下 h の中に収める
    c.lineJoin = 'round'; c.beginPath(); for (const p of pts) c.lineTo(X(p.x), Y(p.y));
    c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#57c3e6'; for (let i = 0; i < pts.length - 1; i++) if ('av'.includes(pts[i].m)) { c.fillStyle = pts[i].m === 'a' ? '#57c3e6' : RED; c.fillRect(X(pts[i].x), Y(pts[i].y) - 2, X(pts[i + 1].x) - X(pts[i].x), 4); }
    const dot = (x, y, r, col) => { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(X(x), Y(y) - 4, r, 0, TAU); c.fill(); c.stroke(); };
    dot(w.goal.x, w.goal.y, 6, RED); dot(Math.max(0, Math.min(len, w.ball.x)), w.ball.y, 6, '#fff');
  }
  root.Draw = { scene, minimap, snowman, gadget, gadgetBack, snowball, THEME, pine };
})(window);

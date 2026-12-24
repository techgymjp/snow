// 雪玉の物理。描画から独立しているので Node でも動く (tools/check.js)。
(function (root) {
  const G = 700, DT = 1 / 240, N = 24;
  const R0 = 13, RMAX = 36, RMIN = 7, VMAX = 720, BODY = 36, CELL = 8;
  const GROW = 0.62;                       // 雪1マスあたりの太りやすさ
  const BREAK = 8500, WARP = 27;                      // 氷ブロックが割れる (衝突速度 × 半径)
  const MAT = {
    //  roll: 転がり抵抗, e: 跳ね返り, hard: 当たったときのへこみやすさ
    s: { roll: 78, e: 0.22, hard: 0.35 },
    i: { roll: 10, e: 0.3, hard: 0.9 },
    d: { roll: 100, e: 0.05, hard: 0.1 },
    w: { roll: 25, e: 0.3, hard: 0.5 },
    rock: { roll: 60, e: 0.5, hard: 1.2 },
    house: { roll: 70, e: 0.35, hard: 0.8 },
    ice: { roll: 20, e: 0.4, hard: 1.1 },
    log: { roll: 45, e: 0.3, hard: 0.6 }
  };

  function compile(level) {
    const pts = [{ x: 0, y: 0, m: 's' }];
    let x = 0, y = 0;
    for (const [dx, dy, m, shape] of level.land) {
      pts[pts.length - 1].m = m;
      const k = shape ? Math.ceil(dx / 14) : 1;
      for (let i = 1; i <= k; i++) {
        const t = i / k;
        const f = shape === 1 ? t * t * (3 - 2 * t) : shape === 2 ? t * t : shape === 3 ? 1 - (1 - t) * (1 - t) : t;
        pts.push({ x: x + dx * t, y: y + dy * f, m });
      }
      x += dx; y += dy;
    }
    const lips = [];                       // 坂やジャンプ台の先端
    for (let i = 1; i < pts.length; i++) if (pts[i].x - pts[i - 1].x <= 8 && pts[i].y - pts[i - 1].y >= 100) lips.push(pts[i - 1].x);
    return { pts, len: x, lips };
  }

  function segAt(c, x) {
    let a = 0, b = c.pts.length - 2;
    while (a < b) { const m = (a + b + 1) >> 1; if (c.pts[m].x <= x) a = m; else b = m - 1; }
    return a;
  }
  function heightAt(c, x) {
    const i = segAt(c, x), p = c.pts[i], q = c.pts[i + 1];
    return p.y + (q.y - p.y) * Math.min(1, Math.max(0, (x - p.x) / (q.x - p.x)));
  }

  function create(level) {
    const course = compile(level), obs = [];
    for (const o of level.obs) {
      const gy = heightAt(course, o.x);
      if (o.t === 'rock') obs.push({ t: 'rock', x: o.x, y: gy - o.r * 0.45, r: o.r });
      if (o.t === 'tree') obs.push({ t: 'tree', x: o.x, y: gy - 150, r: 54, gy });
      if (o.t === 'fire') obs.push({ t: 'fire', x: o.x, y: gy, r: 62 });
      if (o.t === 'log') obs.push({ t: 'log', x: o.x - o.w / 2, y: o.y, w: o.w, h: 18 });
      if (o.t === 'bumper') obs.push({ t: 'bumper', x: o.x, y: gy - o.up, r: o.r, gy, hit: -9 });
      if (o.t === 'seesaw') obs.push({ t: 'seesaw', x: o.x, y: gy, hit: -9 });
      if (o.t === 'spring') obs.push({ t: 'spring', x: o.x, y: gy, vx: o.vx, vy: o.vy, hit: -9 });
      if (o.t === 'cannon') obs.push({ t: 'cannon', x: o.x, y: gy, vx: o.vx, vy: o.vy, hit: -9 });
      if (o.t === 'warp') obs.push({ t: 'warp', x: o.x, y: gy - 27, gy, r: WARP, tx: o.to, ty: heightAt(course, o.to) - o.up, hit: -9 });
      if (o.t === 'mill') obs.push({ t: 'mill', x: o.x, y: gy, w: o.w, h: o.h, ax: o.ax, ay: o.ay });
      if (o.t === 'tunnel') obs.push({ t: 'house', x: o.x, y: gy - o.gap - o.h, w: o.w, h: o.h, gap: o.gap, gy });
      if (o.t === 'ice') for (let i = 0; i < o.n; i++) obs.push({ t: 'ice', x: o.x - 17, y: gy - o.gap - 34 * (i + 1), w: 34, h: 34, dead: false, gap: i ? 0 : o.gap, gy });
    }
    const w = {
      level, course, obs, strokes: 0, state: 'ready', time: 0, clock: 0, events: [], jumps: 0, got: 0, jump: null,
      coins: level.coins.map(([x, up]) => ({ x, y: heightAt(course, x) - up, got: false })),
      snow: new Float32Array(Math.ceil(course.len / CELL) + 1).fill(1),
      goal: { x: level.goal, y: heightAt(course, level.goal) - BODY * 0.92, r: BODY },
      ball: { x: 110, y: 0, vx: 0, vy: 0, r: R0, rot: 0, av: 0, shape: new Array(N).fill(1), lump: 0, ground: false }
    };
    w.ball.y = heightAt(course, 110) - R0;
    return w;
  }

  function lump(b) {
    let s = 0;
    for (const v of b.shape) s += 1 - v;
    b.lump = Math.min(1, s / N * 5);
  }

  // 大きい雪玉ほど勢いが出る
  const maxSpeed = b => VMAX * Math.pow(b.r / R0, 0.15);

  function shoot(w, angle, power) {
    if (w.state !== 'ready') return false;
    // 上向きに打つほど弱い: 谷ごえはジャンプ台やバネの仕事
    const b = w.ball, v = maxSpeed(b) * (1 - 0.42 * Math.max(0, -Math.sin(angle))) * Math.min(1, Math.max(0, power));
    b.vx = Math.cos(angle) * v; b.vy = Math.sin(angle) * v;
    w.strokes++; w.state = 'moving'; w.time = 0; w.still = 0; w.ax = b.x; w.ay = b.y;
    return true;
  }

  function radiusAt(b, ang) {
    let k = ((ang - b.rot) / (Math.PI * 2)) % 1; if (k < 0) k += 1;
    k *= N; const i = Math.floor(k), f = k - i;
    return b.r * (b.shape[i % N] * (1 - f) + b.shape[(i + 1) % N] * f);
  }

  function reshape(b, ang, fn, width) {
    for (let i = 0; i < N; i++) {
      let d = (i / N * Math.PI * 2 + b.rot - ang) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      const f = Math.exp(-(d * d) / (width * width));
      if (f > 0.02) b.shape[i] = fn(b.shape[i], f);
    }
    lump(b);
  }

  function contact(w, nx, ny, pen, mat) {
    const b = w.ball, M = MAT[mat];
    b.x += nx * pen; b.y += ny * pen;
    const vn = b.vx * nx + b.vy * ny, tx = -ny, ty = nx;
    let vt = b.vx * tx + b.vy * ty;
    if (vn < 0) {
      const hit = -vn;
      if (hit > 60) w.events.push({ t: 'hit', x: b.x - nx * b.r, y: b.y - ny * b.r, v: hit, mat });
      if (hit > 170) {           // 強くぶつかると、その面がへこみ、少し欠ける
        const depth = Math.min(0.34, (hit - 170) / 1300) * M.hard;
        reshape(b, Math.atan2(-ny, -nx), (s, f) => Math.max(0.62, s * (1 - depth * f)), 0.75);
        b.r = Math.max(RMIN + 1, b.r * (1 - depth * 0.12));
      }
      vt *= 1 - Math.min(0.25, hit / 3200);
      const out = hit > 45 ? hit * M.e : 0;
      b.vx = tx * vt + nx * out; b.vy = ty * vt + ny * out;
    } else { b.vx = tx * vt + nx * vn; b.vy = ty * vt + ny * vn; }
    if (vn < 45) {
      // いびつなほど転がりにくく、大きいほど転がりやすい
      const res = M.roll * (1 + 2.2 * b.lump) * Math.pow(R0 / b.r, 0.4) * DT;
      const s = Math.sign(vt) * Math.min(Math.abs(vt), res);
      b.vx -= tx * s; b.vy -= ty * s; vt -= s;
    }
    if (mat === 'w' && vt < 640) {           // ジャンプ台は乗ると自動で加速する
      const a = Math.min(640 - vt, 3200 * DT); b.vx += tx * a; b.vy += ty * a; vt += a;
    }
    b.av = vt / b.r;
    if (ny < -0.3) b.ground = true;
    if (w.jump && b.x > w.jump.x + 60) {      // 大ジャンプの着地
      const dist = b.x - w.jump.x;
      if (dist > 330) { w.jumps++; w.events.push({ t: 'jump', x: b.x, y: b.y, dist }); }
      w.jump = null;
    }
    w.mat = mat;
    if (mat === 's' || mat === 'd') {
      const d = Math.abs(vt) * DT, i = Math.floor(b.x / CELL);
      if (i >= 0 && i < w.snow.length && d > 0) {
        const eat = Math.min(w.snow[i], d / CELL);
        w.snow[i] -= eat;
        b.r = Math.min(RMAX, Math.sqrt(b.r * b.r + eat * CELL * GROW * (mat === 'd' ? 3 : 1)));
        const heal = Math.min(1, d / 26) * (eat > 0 ? 1 : 0.3);
        reshape(b, Math.atan2(-ny, -nx), (s, f) => s + (1 - s) * heal * f, 0.5);
      }
    }
  }

  function boxHit(w, o) {
    const b = w.ball;
    const cx = Math.max(o.x, Math.min(o.x + o.w, b.x)), cy = Math.max(o.y, Math.min(o.y + o.h, b.y));
    let dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    if (d === 0) { dy = -1; d = 1; }
    const nx = dx / d, ny = dy / d, R = radiusAt(b, Math.atan2(-ny, -nx));
    if (Math.hypot(b.x - cx, b.y - cy) >= R) return;
    const hit = -(b.vx * nx + b.vy * ny);
    if (o.t === 'ice' && hit * b.r > BREAK) {
      o.dead = true; b.vx *= 0.82; b.vy *= 0.82;
      w.events.push({ t: 'break', x: o.x + o.w / 2, y: o.y + o.h / 2 });
      return;
    }
    contact(w, nx, ny, R - Math.hypot(b.x - cx, b.y - cy), o.t);
  }

  // ゲームオーバー: water / valley / out / limit
  function lose(w, why) {
    w.state = 'lost'; w.why = why;
    w.events.push({ t: 'lost', why, x: w.ball.x, y: w.ball.y });
  }

  function bump(w, o) {
    const b = w.ball, dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 1, R = b.r + o.r;
    if (d >= R) return;
    const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
    b.x += nx * (R - d); b.y += ny * (R - d);
    if (vn < 0) {
      const out = Math.max(340, -vn * 1.05);
      b.vx += nx * (out - vn); b.vy += ny * (out - vn);
      o.hit = w.clock; w.jump = null; w.events.push({ t: 'bump', x: o.x, y: o.y });
    }
  }

  function gadgets(w) {
    const b = w.ball;
    for (const o of w.obs) {
      if (o.t === 'rock') {
        const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 1, R = radiusAt(b, Math.atan2(-dy, -dx));
        if (d < R + o.r) contact(w, dx / d, dy / d, R + o.r - d, 'rock');
      } else if (o.t === 'tree') {          // 枝葉に突っこむと勢いが落ちる
        const inside = Math.hypot(b.x - o.x, b.y - o.y) < o.r + b.r * 0.5;
        if (inside) { b.vx *= 1 - 2.6 * DT; b.vy *= 1 - 2.6 * DT; if (!o.in) w.events.push({ t: 'leaf', x: b.x, y: b.y }); }
        o.in = inside;
      } else if (o.t === 'fire') {
        if (Math.hypot(b.x - o.x, b.y - o.y + 20) < o.r + b.r * 0.5) { b.r = Math.max(RMIN + 2, b.r - 24 * DT); b.hot = w.clock; }
      } else if (o.t === 'mill') {          // 小さい雪玉ほど風に流される
        if (b.x > o.x && b.x < o.x + o.w && b.y < o.y + 80 && b.y > o.y - o.h) {
          const k = Math.sqrt(R0 / b.r) * (b.ground ? 0.2 : 1);
          b.vx += o.ax * k * DT; b.vy += (b.ground ? 0 : o.ay * k) * DT;
        }
      } else if (o.t === 'bumper') bump(w, o);
      else if (o.t === 'seesaw') {
        if (w.clock - o.hit > 1.5 && Math.abs(b.x - o.x + 36) < 30 && b.y + b.r > o.y - 16) {
          o.hit = w.clock; b.vx = 470; b.vy = -640; b.y -= 6; w.jump = null;
          w.events.push({ t: 'seesaw', x: b.x, y: b.y });
        }
      } else if (o.t === 'cannon') {
        if (w.clock - o.hit > 1 && Math.abs(b.x - o.x) < 28 && b.y + b.r > o.y - 30) {
          o.hit = w.clock; b.x = o.x; b.y = o.y - 40 - b.r; b.vx = o.vx; b.vy = o.vy; w.jump = null;
          w.events.push({ t: 'cannon', x: b.x, y: b.y });
        }
      } else if (o.t === 'warp') {            // 輪より小さい雪玉だけが吸いこまれる
        if (b.r < o.r - 1 && Math.hypot(b.x - o.x, b.y - o.y) < o.r) {
          const v = Math.max(340, Math.hypot(b.vx, b.vy) * 0.8);
          w.events.push({ t: 'warp', x: b.x, y: b.y }, { t: 'warp', x: o.tx, y: o.ty });
          o.hit = w.clock; b.x = o.tx; b.y = o.ty; b.vx = v; b.vy = -v * 0.35; w.jump = null; w.warped = true;
        }
      } else if (o.t === 'spring') {
        if (w.clock - o.hit > 1 && Math.abs(b.x - o.x) < 30 && b.y + b.r > o.y - 20) {
          o.hit = w.clock; b.vx = o.vx; b.vy = o.vy; b.y -= 6; w.jump = null;
          w.events.push({ t: 'spring', x: b.x, y: b.y });
        }
      } else if (!o.dead) boxHit(w, o);
    }
    for (const c of w.coins) if (!c.got && Math.hypot(b.x - c.x, b.y - c.y) < b.r + 15) {
      c.got = true; w.got++; w.events.push({ t: 'coin', x: c.x, y: c.y });
    }
  }

  function step(w) {
    if (w.state !== 'moving') return;
    const b = w.ball, c = w.course;
    w.time += DT; w.clock += DT;
    b.vy += G * DT;
    const drag = 1 - 0.05 * DT; b.vx *= drag; b.vy *= drag;
    b.x += b.vx * DT; b.y += b.vy * DT; b.rot += b.av * DT;
    const wasGround = b.ground; b.ground = false;

    for (let i = segAt(c, b.x - b.r - 2); i < c.pts.length - 1 && c.pts[i].x <= b.x + b.r + 2; i++) {
      const p = c.pts[i], q = c.pts[i + 1], sx = q.x - p.x, sy = q.y - p.y, L2 = sx * sx + sy * sy;
      const t = Math.max(0, Math.min(1, ((b.x - p.x) * sx + (b.y - p.y) * sy) / L2));
      const dx = b.x - p.x - sx * t, dy = b.y - p.y - sy * t, L = Math.sqrt(L2);
      let d = Math.hypot(dx, dy), nx, ny;
      // 線の上側(空側)の向き
      const ux = sy / L, uy = -sx / L, side = dx * ux + dy * uy;
      if (side < 0 && b.x >= p.x && b.x <= q.x) { nx = ux; ny = uy; d = side; }
      else if (d > 1e-6 && side >= 0) { nx = dx / d; ny = dy / d; }
      else continue;
      const R = radiusAt(b, Math.atan2(-ny, -nx));
      if (d < R) {
        if (p.m === 'a' || p.m === 'v') return lose(w, p.m === 'a' ? 'water' : 'valley');
        contact(w, nx, ny, R - d, p.m);
      }
    }
    gadgets(w);
    if (wasGround && !b.ground && b.vx > 0 && c.lips.some(x => b.x > x - 30 && b.x < x + 40)) w.jump = { x: b.x };
    if (b.x < -10 || b.x > c.len + 10) return lose(w, 'out');

    if (Math.hypot(b.x - w.goal.x, b.y - w.goal.y) < b.r + w.goal.r) {
      w.state = 'goal'; w.events.push({ t: 'goal', x: b.x, y: b.y }); return;
    }

    // ほとんど動かない状態が続いたら停止
    w.still += DT;
    if (w.still > 0.4) {
      if (Math.hypot(b.x - w.ax, b.y - w.ay) < 1.6 || w.time > 25) {
        b.vx = b.vy = b.av = 0; w.state = 'ready'; w.jump = null; w.events.push({ t: 'stop' });
        if (w.strokes >= w.level.limit) lose(w, 'limit');
      }
      w.still = 0; w.ax = b.x; w.ay = b.y;
    }
  }

  function score(w) {
    const k = w.strokes, base = Math.max(100, 500 + (w.level.par - k) * 150);
    const ace = k === 1 ? 300 : 0, coin = w.got * 20, jump = w.jumps * 100;
    return { base, ace, coin, jump, total: base + ace + coin + jump };
  }

  // 1打前に戻せるように、状態をまるごと写す
  function clone(w) {
    return { ...w, events: [], obs: w.obs.map(o => ({ ...o })), coins: w.coins.map(o => ({ ...o })), snow: w.snow.slice(), jump: null, ball: { ...w.ball, shape: w.ball.shape.slice() } };
  }

  const P = { clone, G, N, R0, RMAX, RMIN, BODY, CELL, DT, create, step, shoot, heightAt, segAt, radiusAt, maxSpeed, score };
  root.Phys = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);

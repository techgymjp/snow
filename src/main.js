// 進行・入力・画面。
{
  const P = Phys, $ = id => document.getElementById(id), cv = $('cv'), c = cv.getContext('2d', { alpha: false });
  // Android アプリ (Capacitor) で動いているか。Web 版では Capacitor がないので何もしない
  const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const plugin = n => (NATIVE && Capacitor.Plugins ? Capacitor.Plugins[n] : null);
  const SITE = 'https://techgymjp.github.io/snow/', UNDO_MAX = 5;
  const touch = NATIVE || matchMedia('(pointer: coarse)').matches || !matchMedia('(hover: hover)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V = { W: 0, H: 0, dpr: 1, flakes: calm ? 0 : touch ? 10 : 36 };
  let maxDpr = touch ? 1.5 : 2;
  const mem = {
    get(k, d) { try { const v = localStorage.getItem('snowgolf.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('snowgolf.' + k, JSON.stringify(v)); } catch (e) { /* 保存できなくても遊べる */ } }
  };
  let lang = mem.get('lang', null), t, best = mem.get('best', {}), muted = mem.get('mute', false);
  if (!I18N.L[lang]) lang = I18N.detect(navigator.languages || [navigator.language]);
  const label = i => `${LEVELS[i].stage + 1}-${LEVELS.slice(0, i + 1).filter(l => l.stage === LEVELS[i].stage).length}`;

  let mode = 'load', idx = 0, w, drag = null, key = null, acc = 0, last = 0, now = 0, idle = 0, intro = 0, cues = 0, share = '', before = null, undos = 0, busy = false, cardTop = 0;
  const S = { cam: { x: 0, y: 0, z: 1, ax: 0.4, ay: 0.6 }, parts: [], trail: [], stage: 0, now: 0, T: 0, aim: null };
  const MAXP = touch ? 50 : 140;

  function resize() {
    V.W = innerWidth; V.H = innerHeight; V.dpr = Math.min(devicePixelRatio || 1, maxDpr);
    cv.width = Math.round(V.W * V.dpr); cv.height = Math.round(V.H * V.dpr);
    if (mode === 'pause') Draw.scene(c, V, w, S);
    if (mode === 'card') cardTop = $('card').firstElementChild.getBoundingClientRect().top;
  }
  addEventListener('resize', resize); resize();

  /* ---- ことば ---- */
  function setLang(k) {
    lang = k; t = I18N.L[k];
    document.documentElement.lang = k; document.documentElement.dir = I18N.rtl(k) ? 'rtl' : 'ltr';
    document.title = t.title;
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t[e.dataset.t]; });
    $('bPause').ariaLabel = t.pause; $('privacy').href = k === 'ja' ? 'https://techgym.jp/privacy-policy/' : 'https://techgym.jp/privacy-policy-en/'; $('bMute').ariaLabel = '♪';
  }
  for (const k in I18N.L) $('lang').add(new Option(I18N.L[k].lang, k));
  setLang(lang); $('lang').value = lang;
  $('lang').onchange = e => { setLang(e.target.value); mem.set('lang', lang); };

  /* ---- 画面の切り替え ---- */
  function show(id) {
    for (const k of ['load', 'title', 'stages', 'how', 'pause', 'undo', 'card']) $(k).hidden = k !== id;
    document.body.classList.toggle('result', id === 'card');
    Ads.setBanner(['title', 'how', 'pause', 'card'].includes(id));
  }
  // 画面を移る前に全画面広告をはさむ (Web 版ではそのまま進む)
  async function via(fn) {
    if (busy) return;
    busy = true; try { await Ads.showInterstitial(3000); } finally { busy = false; }
    fn();
  }
  function pause() { if (mode !== 'play') return; mode = 'pause'; drag = null; S.aim = null; show('pause'); }
  function resume() { if (mode !== 'pause') return; mode = 'play'; show(''); }
  function title() {
    mode = 'title'; w = P.create(LEVELS[0]); w.state = 'goal'; w.coins = []; w.obs = [];
    w.ball.r = 27; w.ball.rot = 0; S.stage = 0; S.T = 99; S.parts = []; S.aim = null; S.trail = [];
    $('hud').hidden = $('tip').hidden = true; show('title');
  }
  function start(i) {
    idx = i; mode = 'play'; w = P.create(LEVELS[i]); S.stage = LEVELS[i].stage;
    S.parts = []; S.trail = []; S.aim = null; drag = key = null; acc = 0; cues = 0; before = null; undos = 0;
    intro = calm ? 0 : 1.9;
    show(''); $('hud').hidden = false; $('no').textContent = label(i); $('stage').textContent = t['s' + LEVELS[i].stage];
    tip(LEVELS[i].tip ? t[LEVELS[i].tip] : ''); pips();
    camera(1, intro ? w.goal.x : null);
  }
  function tip(s) { $('tip').textContent = s; $('tip').hidden = !s; }
  function pips() {
    const n = w.level.limit, l = n - w.strokes;
    $('left').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < l ? '' : 'used'}"></i>`).join('');
    $('left').ariaLabel = `${t.strokes} ${w.strokes}/${n}`;
  }
  function toast(s) { const e = $('toast'); e.textContent = s; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  function finish() {
    mode = 'card'; const s = P.score(w), k = label(idx), won = w.state === 'goal', lastOne = idx === LEVELS.length - 1;
    let rows = [];
    if (won) {
      best[k] = Math.max(best[k] || 0, s.total); mem.set('best', best);
      rows = [[`${t.strokes} ${w.strokes}`, s.base]];
      if (s.ace) rows.push([t.ace, '+' + s.ace]); if (s.coin) rows.push([`${t.coins} ${w.got}/${w.coins.length}`, '+' + s.coin]); if (s.jump) rows.push([t.jump, '+' + s.jump]);
      if (undos) rows.push([t.redo, undos]);
      rows.push([t.score, s.total, 1], [t.best, best[k]]);
      if (lastOne) rows.push([t.total, Object.values(best).reduce((a, b) => a + b, 0)]);
    }
    $('cHead').textContent = won ? (lastOne && LEVELS.every((_, i) => best[label(i)]) ? t.all : t.clear) : t.over;
    $('cWhy').textContent = won ? '' : t[w.why]; $('cWhy').hidden = won;
    $('cRows').innerHTML = rows.map(r => `<dt class="${r[2] ? 'sum' : ''}">${r[0]}</dt><dd class="${r[2] ? 'sum' : ''}">${r[1]}</dd>`).join(''); $('cRows').hidden = !won;
    $('cNext').textContent = won ? (lastOne ? t.courses : t.next) : t.retry; $('cRetry').hidden = !won;
    $('cNext').onclick = () => { ui(); if (!won) via(() => start(idx)); else if (lastOne) stages(); else via(() => start(idx + 1)); };
    share = won ? `${t.msg.replace('{t}', t.title).replace('{n}', s.total)} (${k})` : `${t.title} ${k} ${t.over}`;
    if (undos) share += ` ${t.redo}: ${undos}`;
    share += ' #techgym';
    tip(''); show('card'); cardTop = $('card').firstElementChild.getBoundingClientRect().top; $('cNext').focus({ preventScroll: true });
  }
  function stages() {
    mode = 'title'; $('hud').hidden = $('tip').hidden = true;
    $('list').innerHTML = Draw.THEME.map((_, s) => `<section style="all:unset;display:block"><h3>${t['s' + s]}</h3><div>` + LEVELS.map((l, i) => l.stage !== s ? '' :
      `<button data-i="${i}" style="background:${Draw.THEME[s].main}">${label(i)}<small>${best[label(i)] ? t.best + ' ' + best[label(i)] : '–'}</small></button>`).join('') + '</div></section>').join('');
    show('stages');
  }
  function how() {
    const rows = [['a', 'ball'], ['b', 'ice'], ['c', 'bumper'], ['d', 'ramp'], ['e', 'slope'], ['f', 'seesaw'], ['g', 'fire'], ['h', 'warp'], ['i', 'cannon'], ['o', 'water']];
    if (!touch) rows.splice(1, 0, ['pc', 'key']);
    $('rules').innerHTML = rows.map(r => `<li><canvas width="112" height="112"></canvas><span>${t[r[0]]}</span></li>`).join('');
    [...$('rules').querySelectorAll('canvas')].forEach((e, i) => icon(e.getContext('2d'), rows[i][1]));
    show('how');
  }
  function icon(x, k) {
    const f = { clock: 9, ball: { r: 13 } }, one = new Array(24).fill(1), INK = '#17324a';
    x.scale(2, 2); x.fillStyle = '#2f8fd6'; x.fillRect(0, 0, 56, 56); x.fillStyle = '#fff';
    const ground = () => { x.fillStyle = '#fff'; x.fillRect(0, 44, 56, 12); };
    const obj = (o, s) => { x.save(); x.translate(28, 44); x.scale(s, s); Draw.gadget(x, f, { x: 0, y: 0, hit: -9, gy: 0, ...o }, 1); x.restore(); };
    if (k === 'ball') { ground(); x.strokeStyle = '#ffb43a'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(8, 42); x.lineTo(24, 30); x.stroke(); Draw.snowball(x, 32, 25, { shape: one, rot: 0 }, 11); }
    if (k === 'key') { x.strokeStyle = INK; x.lineWidth = 2; for (const [a, b, r] of [[28, 18, -90], [14, 34, 180], [28, 34, 90], [42, 34, 0]]) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(a - 6.5, b - 7, 13, 14, 3); x.fill(); x.stroke(); x.save(); x.translate(a, b); x.rotate(r * Math.PI / 180); x.fillStyle = INK; x.beginPath(); x.moveTo(-2, -3); x.lineTo(3, 0); x.lineTo(-2, 3); x.fill(); x.restore(); } }
    if (k === 'ice') { ground(); obj({ t: 'ice', x: 6, y: -34, w: 34, h: 34 }, 0.8); Draw.snowball(x, 16, 28, { shape: one, rot: 0 }, 14); }
    if (k === 'bumper') { ground(); obj({ t: 'bumper', y: -30, r: 24 }, 0.65); }
    if (k === 'seesaw') { ground(); obj({ t: 'seesaw' }, 0.36); }
    if (k === 'fire') { ground(); obj({ t: 'fire' }, 0.55); }
    if (k === 'warp') { ground(); x.save(); x.translate(26, 26); x.scale(0.75, 0.75); Draw.gadget(x, { clock: 9, ball: { r: 13 } }, { t: 'warp', x: 0, y: 0, tx: 999, ty: 0, r: 27 }, 1); x.restore(); Draw.snowball(x, 26, 26, { shape: one, rot: 0 }, 8); }
    if (k === 'cannon') { ground(); obj({ t: 'cannon', vx: 1, vy: -0.9, x: -8 }, 0.6); }
    if (k === 'ramp' || k === 'slope') {
      x.fillStyle = k === 'ramp' ? '#ffb43a' : '#fff'; x.beginPath();
      if (k === 'ramp') { x.moveTo(0, 48); x.quadraticCurveTo(26, 46, 36, 26); x.lineTo(36, 56); x.lineTo(0, 56); } else { x.moveTo(0, 14); x.quadraticCurveTo(16, 40, 38, 40); x.lineTo(38, 56); x.lineTo(0, 56); }
      x.fill(); Draw.snowball(x, k === 'ramp' ? 44 : 46, k === 'ramp' ? 14 : 30, { shape: one, rot: 0 }, 7);
    }
    if (k === 'water') { ground(); x.fillStyle = '#176c9c'; x.fillRect(12, 40, 44, 16); x.fillStyle = '#57c3e6'; x.fillRect(12, 40, 44, 5); Draw.snowball(x, 32, 36, { shape: one, rot: 0 }, 9); }
  }

  const ui = () => { Sound.unlock(); Sound.play('pop', 0.6); };
  const on = (id, fn) => { $(id).onclick = () => { ui(); fn(); }; };
  on('bPlay', () => { const n = LEVELS.findIndex((_, i) => !best[label(i)]); via(() => start(n < 0 ? 0 : n)); });
  on('bStages', stages); on('bHow', how); on('bPause', pause);
  on('pResume', () => via(resume));
  for (const k of ['cHome', 'pHome']) on(k, () => via(title));
  for (const k of ['cRetry', 'pRetry']) on(k, () => via(() => start(idx)));
  document.querySelectorAll('.back').forEach(b => { b.onclick = () => { ui(); b.closest('#how') ? via(title) : title(); }; });
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) { ui(); via(() => start(+b.dataset.i)); } };
  const applyMute = () => { document.body.classList.toggle('muted', muted); Sound.mute(muted); };
  $('bMute').onclick = () => { muted = !muted; mem.set('mute', muted); applyMute(); ui(); }; applyMute();
  $('cShare').onclick = async () => {
    if (plugin('Share')) { try { await plugin('Share').share({ title: t.title, text: share, url: SITE }); } catch (e) { /* 閉じただけ */ } return; }
    const url = SITE;
    if (navigator.share) { try { await navigator.share({ title: t.title, text: share, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    let ok = false;
    try { await navigator.clipboard.writeText(`${share} ${url}`); ok = true; } catch (e) {
      const a = document.createElement('textarea'); a.value = `${share} ${url}`; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove();
    }
    if (ok) { $('cShare').textContent = t.copied; setTimeout(() => { $('cShare').textContent = t.share; }, 1600); }
  };

  /* ---- 操作: 引っぱって、はなす ---- */
  const canAim = () => mode === 'play' && w.state === 'ready';
  cv.addEventListener('pointerdown', e => {
    Sound.unlock();
    if (mode === 'end' && S.T > 1) { S.T = Math.max(S.T, 3.6); return; }
    if (mode !== 'play' || drag) return;
    intro = 0;
    if (!canAim()) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; key = null;
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 古い端末 */ }
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = drag.x - e.clientX, dy = drag.y - e.clientY, d = Math.hypot(dx, dy);
    S.aim = d < 12 ? null : { ang: Math.atan2(dy, dx), pow: Math.min(1, d / Math.min(200, Math.min(V.W, V.H) * 0.42)) };
  });
  const up = (e, fire) => { if (!drag || e.pointerId !== drag.id) return; drag = null; if (fire && S.aim) shoot(); S.aim = null; };
  cv.addEventListener('pointerup', e => up(e, true)); cv.addEventListener('pointercancel', e => up(e, false));
  function shoot() {
    if (!canAim()) return;
    Sound.play('shot', 0.5 + S.aim.pow * 0.5); if (Ads.canReward) before = P.clone(w);
    P.shoot(w, S.aim.ang, Math.max(0.08, S.aim.pow));
    burst(w.ball.x, w.ball.y + w.ball.r, 10, '#fff', 160); S.aim = null; tip(''); pips();
  }
  addEventListener('keydown', e => {
    if (!canAim() || drag || e.target.closest('button,select') && e.key === ' ') return;
    const d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[e.key];
    if (d) { key = key || { ang: -0.5, pow: 0.6 }; key.ang += d[0]; key.pow = Math.max(0.08, Math.min(1, key.pow + d[1])); S.aim = key; intro = 0; e.preventDefault(); }
    if (e.key === ' ') { e.preventDefault(); if (key) { S.aim = key; shoot(); key = null; } else S.aim = key = { ang: -0.5, pow: 0.6 }; }
  });

  /* ---- 進行 ---- */
  function burst(x, y, n, col, v) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n && S.parts.length < MAXP; i++) { const a = Math.random() * 6.28, q = v * (0.3 + Math.random() * 0.7); S.parts.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * 0.4, l: 0.5 + Math.random() * 0.5, s: 3 + Math.random() * 5, c: col }); }
  }
  function events() {
    for (const e of w.events) {
      if (e.t === 'hit') { const hard = e.mat === 'rock' || e.mat === 'house'; Sound.play(hard ? 'rock' : 'hit', Math.min(1, e.v / 400), 0.9 + Math.random() * 0.2); if (e.v > 110) burst(e.x, e.y, Math.min(14, e.v / 30), '#fff', e.v * 0.5); }
      if (e.t === 'coin') { Sound.play('coin', 0.7); burst(e.x, e.y, 7, '#ffd34d', 130); }
      if (e.t === 'break') { Sound.play('crash', 0.8); burst(e.x, e.y, 14, '#9fe2f5', 260); }
      if (e.t === 'bump') { Sound.play('bump'); burst(e.x, e.y, 8, '#ffd34d', 220); }
      if (e.t === 'spring' || e.t === 'seesaw') { Sound.play('spring'); burst(e.x, e.y, 12, '#fff', 220); }
      if (e.t === 'cannon') { Sound.play('cannon'); burst(e.x, e.y, 18, '#fff', 320); }
      if (e.t === 'warp') { Sound.play('warp', 0.6); burst(e.x, e.y, 10, '#7dffcf', 200); S.trail = []; }
      if (e.t === 'leaf') { Sound.play('hit', 0.5); burst(e.x, e.y, 14, '#fff', 150); }
      if (e.t === 'jump') { Sound.play('jump', 0.9); toast(t.jump + ' +100'); }
      if (e.t === 'goal') { mode = 'end'; S.T = 0; cues = 0; }
      if (e.t === 'lost') {
        mode = 'end'; S.T = 0; Sound.play(e.why === 'water' ? 'splash' : 'over'); if (e.why === 'water') { Sound.play('over', 0.7); burst(e.x, e.y, 30, '#57c3e6', 380); }
        toast(t[e.why]);
      }
    }
    w.events.length = 0;
  }
  const CUES = [[0.6, 'hit'], [1.4, 'pop'], [2.05, 'pop'], [2.3, 'clear']];
  function ending(dt) {
    S.T += dt;
    if (w.state === 'goal') {
      while (cues < CUES.length && S.T > CUES[cues][0]) {
        Sound.play(CUES[cues][1]); const y = w.goal.y - 60; burst(w.goal.x, y, 8, '#fff', 150);
        if (cues === 3) for (const col of ['#e2383f', '#ffd34d', '#57c3e6', '#18a56b']) burst(w.goal.x, y - 40, 14, col, 420);
        cues++;
      }
      if (S.T > 4) finish();
    } else if (before && undos < UNDO_MAX && Ads.canReward) { if (S.T > 2.2) offer(); } else if (S.T > 1.3) finish();
  }
  // 失敗したら、広告を見て1打前に戻れる。選ばなければ数秒で結果へ
  function offer() {
    mode = 'undo'; S.T = 0; $('uWhy').textContent = t[w.why]; $('uWatch').textContent = `▶ ${t.undo} (${UNDO_MAX - undos})`; show('undo');
  }
  on('uNext', finish);
  on('uWatch', async () => {
    if (mode !== 'undo') return;
    mode = 'ad'; const r = await Ads.showRewarded();
    if (r !== 'rewarded') return finish();
    w = before; before = null; undos++; mode = 'play'; S.trail = []; S.parts = []; acc = 0; show(''); pips(); camera(1);
  });
  function camera(k, atX) {
    const wide = V.H < 560 && V.W > V.H;                       // 小さい横画面
    const C = S.cam; let x, y, z = Math.max(0.55, Math.min(1.25, Math.min(V.W / 540, V.H / 480))), ax = 0.36, ay = wide ? 0.52 : 0.62;
    if (mode === 'title') { x = w.goal.x; y = w.goal.y; z = Math.min(2.1, V.W / 210, V.H / 330); ax = 0.5; ay = V.H < 560 ? 0.66 : NATIVE ? 0.52 : 0.56; }
    else if (w.state === 'goal') { x = w.goal.x; y = w.goal.y - 20; z *= 1.45; ax = wide ? 0.19 : 0.5; ay = wide ? (NATIVE && mode === 'card' ? 0.52 : 0.6) : 0.42;
      // 縦画面では、結果カードのすぐ上に雪だるまが立つようにする
      if (mode === 'card' && !wide) { z = Math.min(z, (cardTop - 14) / 150); ay = Math.min(ay, (cardTop - 8 - 56 * z) / V.H); }
    }
    else { x = w.ball.x + Math.max(-60, Math.min(110, w.ball.vx * 0.16)); y = w.ball.y; if (atX != null) { x = atX; y = P.heightAt(w.course, Math.max(0, Math.min(w.course.len, atX))) - 40; } else if (w.state === 'moving') y = Math.min(y, w.ball.y); }
    for (const [n, v] of [['x', x], ['y', y], ['z', z], ['ax', ax], ['ay', ay]]) C[n] += (v - C[n]) * k;
  }

  let slow = 0, frames = 0;
  function loop(ms) {
    requestAnimationFrame(loop);
    if (mode === 'load' || mode === 'pause' || document.hidden) { last = ms; return; }
    const moving = mode === 'play' && w.state === 'moving' || mode === 'end' || drag || intro > 0;
    if (!moving && touch && (idle = !idle)) return;              // 待っている間は半分のコマ数
    const covered = !$('stages').hidden || !$('how').hidden; if (covered) { last = ms; return; }
    const raw = (ms - last) / 1000, dt = Math.min(0.05, raw); last = ms; now += dt; S.now = now;
    // 重い端末では解像度を下げる
    if (moving && raw < 0.2) { frames++; slow += raw; if (frames === 50) { if (slow / 50 > 0.023 && maxDpr > 0.75) { maxDpr = Math.max(0.75, V.dpr * 0.75); V.flakes = Math.min(V.flakes, 6); resize(); } frames = slow = 0; } }
    if (mode === 'play') {
      acc += dt; while (acc >= P.DT) { if (w.state === 'moving') P.step(w); acc -= P.DT; }
      if (w.state === 'moving') { S.trail.push([w.ball.x, w.ball.y, w.ball.r * 0.7]); if (S.trail.length > 12) S.trail.shift(); } else if (S.trail.length) S.trail.shift();
      events();
    } else if (mode === 'end') ending(dt);
    else if (mode === 'undo') { S.T += dt; if (S.T > 7) finish(); }
    else S.T += dt;
    for (let i = S.parts.length - 1; i >= 0; i--) { const p = S.parts[i]; p.l -= dt; if (p.l <= 0) { S.parts.splice(i, 1); continue; } p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    if (intro > 0) { intro -= dt; const q = Math.max(0, Math.min(1, (1.5 - intro) / 1.4)), e = q * q * (3 - 2 * q); camera(1 - Math.exp(-dt * 14), w.goal.x + (w.ball.x - w.goal.x) * e); }
    else camera(mode === 'title' ? 1 : 1 - Math.exp(-dt * (mode === 'end' ? 4 : 7)));
    Draw.scene(c, V, w, S);
    if (mode === 'play') { Draw.minimap(c, V, w, $('left').offsetTop - 34); if (idx === 0 && w.strokes === 0 && !S.aim && intro <= 0) hand(); }
  }
  function hand() {                       // 最初の1打だけ指の動きを見せる
    const C = S.cam, q = (now % 2) / 2, k = Math.min(1, q * 1.6), x = V.W * C.ax + (w.ball.x - C.x) * C.z, y = V.H * C.ay + (w.ball.y - C.y) * C.z;
    const s = V.H < 560 ? 0.6 : 1, hx = x - k * 66, hy = y + k * 38 * s; c.globalAlpha = q > 0.8 ? (1 - q) * 5 : 1;
    c.strokeStyle = '#17324a'; c.lineWidth = 3; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(x, y); c.lineTo(hx, hy); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ffe0c4'; c.beginPath(); c.roundRect(hx - 8, hy - 6, 16, 42 * s, 8); c.fill(); c.stroke(); c.globalAlpha = 1;
  }

  /* ---- アプリ ---- */
  document.addEventListener('visibilitychange', () => { if (document.hidden && !Ads.showing) pause(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') mode === 'pause' ? via(resume) : pause(); });
  if (NATIVE) {
    document.body.classList.add('app'); $('legal').hidden = false; $('ver').textContent = window.APP_VERSION;
    plugin('App').addListener('backButton', () => {      // 戻るボタン
      if (busy || Ads.showing || mode === 'ad') return;
      if (mode === 'play') pause();
      else if (mode === 'pause') via(resume);
      else if (mode === 'undo') finish();
      else if (!$('how').hidden) via(title);
      else if (!$('stages').hidden) title();
      else if (mode === 'title' || mode === 'card') plugin('App').exitApp();
    });
    Ads.initDone.then(() => { $('adset').hidden = !Ads.privacyOptionsRequired; });
    $('adset').onclick = e => { e.preventDefault(); Ads.showPrivacyOptions(); };
  }

  // 音をすべて用意し終えてからタイトルを出す
  Sound.load(p => { $('bar').style.transform = `scaleX(${p})`; }).then(() => { title(); requestAnimationFrame(loop); });
  // web-only:start 撮影・動作確認用
  window.__game = { start, get w() { return w; }, S, get mode() { return mode; } };
  // web-only:end
}

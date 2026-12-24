// 効果音とBGMを起動時にすべて波形として作っておく (通信も再生時の計算もなし)。
(function (root) {
  const SR = 22050, TAU = Math.PI * 2, buf = {};
  let ctx = null, bgm = null, muted = false, gain = null;
  const env = (t, d, a) => Math.min(1, t / (a || 0.004)) * Math.pow(Math.max(0, 1 - t / d), 2);
  const bell = (t, f, d) => t < 0 || t > d ? 0 : env(t, d) * (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 3 * t) * Math.max(0, 1 - t * 6));
  const noise = () => Math.random() * 2 - 1;
  const seq = (notes, gap, d) => t => notes.reduce((s, f, i) => s + bell(t - i * gap, f, d), 0) * 0.35;
  let lp = 0;
  const SOUNDS = {
    shot: [0.28, t => { lp += (noise() - lp) * (0.5 - t); return env(t, 0.28) * (lp * 0.9 + Math.sin(TAU * (220 - 380 * t) * t) * 0.5); }],
    hit: [0.16, t => { lp += (noise() - lp) * 0.18; return env(t, 0.16) * (lp * 1.4 + Math.sin(TAU * 95 * t) * 0.6); }],
    rock: [0.14, t => env(t, 0.14) * (Math.sin(TAU * 420 * t) * 0.4 + noise() * 0.25)],
    coin: [0.4, t => (bell(t, 1318, 0.12) + bell(t - 0.07, 1760, 0.32)) * 0.35],
    spring: [0.45, t => env(t, 0.45) * Math.sin(TAU * (180 * t + 700 * t * t + 0.12 * Math.sin(TAU * 26 * t))) * 0.6],
    bump: [0.25, t => env(t, 0.25) * Math.sin(TAU * (520 * t - 500 * t * t)) * 0.6],
    crash: [0.5, t => env(t, 0.5) * noise() * 0.3 + (bell(t, 2100, 0.2) + bell(t - 0.05, 2700, 0.2) + bell(t - 0.11, 1900, 0.3)) * 0.2],
    cannon: [0.5, t => { lp += (noise() - lp) * (0.3 - 0.3 * t); return env(t, 0.5) * (lp * 1.6 + Math.sin(TAU * (90 - 60 * t) * t)) * 0.8; }],
    warp: [0.5, t => env(t, 0.5, 0.05) * Math.sin(TAU * (400 * t + 900 * t * t) + 3 * Math.sin(TAU * 9 * t)) * 0.45],
    splash: [0.7, t => { lp += (noise() - lp) * (0.35 - 0.3 * t); return env(t, 0.7, 0.03) * lp * 1.3; }],
    jump: [0.6, seq([659, 784, 988, 1319], 0.07, 0.35)],
    pop: [0.12, t => env(t, 0.12) * Math.sin(TAU * (300 * t + 1800 * t * t)) * 0.7],
    clear: [1.5, seq([523, 659, 784, 1047, 784, 1047, 1319], 0.11, 0.7)],
    over: [1, seq([392, 370, 330, 262], 0.17, 0.45)],
    bgm: [12.8, null]
  };
  function song() {
    const n = Math.floor(12.8 * SR), d = new Float32Array(n), beat = 0.4;
    const mel = [76, 0, 79, 0, 84, 83, 79, 0, 77, 0, 81, 0, 79, 0, 76, 0, 74, 0, 77, 0, 81, 79, 77, 0, 76, 0, 79, 0, 72, 0, 0, 0];
    const bass = [48, 53, 55, 48].flatMap(b => [b, b + 7, b + 12, b + 7]);
    const add = (m, at, len, g) => {
      const f = 440 * Math.pow(2, (m - 69) / 12), s = Math.floor(at * SR), k = Math.floor(len * SR);
      for (let i = 0; i < k; i++) d[(s + i) % n] += bell(i / SR, f, len) * g;
    };
    mel.forEach((m, i) => m && add(m, i * beat, 1.1, 0.13));
    bass.forEach((m, i) => add(m, i * beat * 2, 0.9, 0.15));
    return d;
  }
  // 1音ずつ用意しながら進み具合を知らせる
  async function load(progress) {
    const names = Object.keys(SOUNDS);
    for (let i = 0; i < names.length; i++) {
      try {
        const k = names[i], len = SOUNDS[k][0], fn = SOUNDS[k][1];
        let d;
        if (fn) { lp = 0; d = new Float32Array(Math.floor(len * SR)); for (let j = 0; j < d.length; j++) d[j] = fn(j / SR); } else d = song();
        buf[k] = d;
      } catch (e) { /* 音なしでも遊べる */ }
      progress((i + 1) / names.length);
      await new Promise(r => setTimeout(r));
    }
    try {
      ctx = new (root.AudioContext || root.webkitAudioContext)();
      gain = ctx.createGain(); gain.gain.value = muted ? 0 : 0.7; gain.connect(ctx.destination);
      for (const k in buf) { const b = ctx.createBuffer(1, buf[k].length, SR); b.getChannelData(0).set(buf[k]); buf[k] = b; }
    } catch (e) { ctx = null; }
  }
  function unlock() {
    if (!ctx || held.size) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!bgm) { bgm = source('bgm', 0.35, 1); bgm.loop = true; bgm.start(); }
  }
  function source(k, vol, rate) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(gain); return s;
  }
  function play(k, vol, rate) { if (ctx && !muted && ctx.state === 'running' && buf[k]) source(k, vol || 1, rate || 1).start(); }
  function mute(m) { muted = m; if (gain) gain.gain.value = m ? 0 : 0.7; }
  // 止める理由 (裏に回った / 広告の表示中) が1つでも残っている間は鳴らさない
  const held = new Set();
  function hold(why, on) {
    on ? held.add(why) : held.delete(why);
    if (ctx && bgm) (held.size ? ctx.suspend() : ctx.resume()).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));
  root.Sound = { load, unlock, play, mute, suspend: () => hold('ad', true), resume: () => hold('ad', false) };
})(window);

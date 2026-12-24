// 全ホールを自動プレイし、クリア可能か・何打で行けるかを調べる。  node tools/check.js [番号...]
const P = require('../src/physics.js'), L = require('../src/levels.js');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clone = P.clone;
let bad = 0;
const only = process.argv.slice(2).map(Number);          // 例: node tools/check.js 7 16
L.forEach((lv, n) => {
  if (only.length && !only.includes(n + 1)) return;
  let pool = [P.create(lv)], out = [], first = 0, timeouts = 0, jumps = 0, big = 0, lost = {}, wins = 0, best = 0;
  for (let k = 1; k <= lv.limit && first < 2; k++) {
    const next = []; let win = 0, tot = 0;
    for (const s of pool) for (let j = 0; j < 400 / pool.length; j++) {
      const w = clone(s); tot++;
      const back = rnd() < 0.1;
      P.shoot(w, back ? -Math.PI + rnd() * 1.2 : -rnd() * 1.35, 0.25 + rnd() * 0.75);
      while (w.state === 'moving') P.step(w);
      const b = w.ball;
      if (![b.x, b.y, b.r].every(Number.isFinite) || b.x < -45 || b.x > w.course.len + 45 || w.jumps > 9) { bad++; console.log('  異常', n + 1, b.x, b.y); }
      if (w.time > 25) timeouts++;
      if (w.state === 'goal') { win++; wins++; jumps += w.jumps; big += b.r; }
      if (w.state === 'lost') lost[w.why] = (lost[w.why] || 0) + 1;
      if (w.state === 'ready') next.push(w);
    }
    if (win) first++;
    next.sort((a, b) => Math.abs(a.goal.x - a.ball.x) - Math.abs(b.goal.x - b.ball.x));
    pool = next.slice(0, 5).concat(next.filter(() => rnd() < 0.05).slice(0, 10));
    if (pool[0]) best = pool[0].ball.x;
    out.push(`${k}打:${(win / tot * 100).toFixed(1)}%`);
  }
  if (!wins || timeouts > 20) bad++;
  console.log(`${n + 1} par${lv.par} ${out.join(' ')} 大J${jumps} 平均半径${(big / wins).toFixed(0)} ${JSON.stringify(lost)} 時間切れ${timeouts} ${wins ? '' : '★未到達 x=' + best}`);
});
process.exit(bad ? 1 : 0);

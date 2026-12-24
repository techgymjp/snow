// Google Play 用の画像を、実際のゲーム画面から全言語ぶん作る (playwright が必要)。
// node tools/store-shots.js [言語コード ...]   例: node tools/store-shots.js ja-JP en-US
// 出力: docs/store/play/<言語コード>/screenshots/*.jpg (1080×1920) と feature-graphic.png (1024×500)
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs');
const root = path.join(__dirname, '..'), CAP = require('../docs/store/listings/captions.json');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const FRAME = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;width:432px;height:768px;display:flex;flex-direction:column;overflow:hidden}
#c{height:112px;display:grid;place-items:center;padding:8px 18px;text-align:center;color:#fff;font:800 30px/1.3 "Noto Sans","Noto Sans CJK JP",sans-serif;text-wrap:balance}:lang(ja){word-break:auto-phrase}:lang(ko){word-break:keep-all}:lang(ur){white-space:nowrap;line-height:2.1}iframe{border:0;width:432px;height:656px}</style><div id="c"><span id="t"></span></div><iframe src="/"></iframe>`;
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u === '/frame') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(FRAME); }
  const f = path.join(root, u === '/' ? 'index.html' : path.normalize(u));
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const at = (w, x, r, up) => { w.ball.r = r; w.ball.x = x; w.ball.y = Phys.heightAt(w.course, x) - up; };
// [名前, コース (ステージ, 何番目), 準備, 撮る条件, 見出しの色]
const SHOTS = [
  ['1-jump', [2, 0], w => { at(w, 1070, 24, 40); Phys.shoot(w, -0.4, 1); w.ball.vx = 520; w.ball.vy = -430; }, w => w.ball.x > 1290, '#b8323c'],
  ['2-aim', [0, 0], null, null, '#1f78bd'],
  ['3-break', [0, 1], w => { at(w, 820, 31, 32); Phys.shoot(w, 0, 1); w.ball.vx = 760; }, w => w.obs.some(o => o.t === 'ice' && o.gone) || w.ball.x > 1040, '#1f78bd'],
  ['4-castle', [5, 0], w => { at(w, 905, 22, 60); Phys.shoot(w, 0, 0.1); }, w => w.ball.x > 1080, '#86459c'],
  ['5-aurora', [4, 0], w => { at(w, 700, 15, 15); }, null, '#1c7a72'],
  ['6-village', [3, 0], w => { at(w, 880, 17, 17); }, null, '#39417f'],
  ['7-complete', [0, 0], w => { w.ball.r = 27; w.ball.x = w.goal.x - 90; w.ball.y = w.goal.y; Phys.shoot(w, -0.2, 0.6); }, 'card', '#1f78bd'],
  ['8-stages', null, null, null, '#1f78bd']
];
(async () => {
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), todo = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(CAP);
  const one = async code => {
    const dir = path.join(root, 'docs/store/play', code); fs.mkdirSync(path.join(dir, 'screenshots'), { recursive: true });
    const ctx = await b.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true, locale: code });
    await ctx.addInitScript(() => localStorage.setItem('snowgolf.best', JSON.stringify({ '1-1': 1500, '1-2': 1350, '1-3': 1200, '1-4': 1100, '2-1': 1250, '2-2': 1050, '3-1': 1300 })));
    const p = await ctx.newPage(); await p.goto(url + 'frame'); await p.waitForTimeout(100);
    const g = p.frames().find(f => f !== p.mainFrame()); await g.waitForSelector('#title:not([hidden])'); await g.evaluate(() => document.fonts.ready);
    const shoot = async (i, name, col) => {
      await p.evaluate(([t, col, lang]) => {
        const c = document.getElementById('c'), s = document.getElementById('t'); c.lang = lang; c.dir = /^(ar|ur)/.test(lang) ? 'rtl' : 'ltr'; c.style.background = col; s.textContent = t;
        let z = 32; do s.style.fontSize = c.style.fontSize = z + 'px'; while ((s.offsetHeight > 96 || s.offsetWidth > 396) && --z > 14);
      }, [CAP[code][i], col, code]);
      await p.screenshot({ path: path.join(dir, 'screenshots', name + '.jpg'), type: 'jpeg', quality: 90 });
    };
    for (let i = 0; i < SHOTS.length; i++) {
      const [name, at2, fn, until, col] = SHOTS[i];
      if (!at2) { await g.evaluate(() => location.reload()).catch(() => {}); await p.waitForTimeout(500); const h = p.frames().find(f => f !== p.mainFrame()); await h.waitForSelector('#title:not([hidden])'); await h.evaluate(() => document.getElementById('bStages').click()); await p.waitForTimeout(400); await shoot(i, name, col); continue; }
      await g.evaluate(([s, n]) => __game.start(LEVELS.indexOf(LEVELS.filter(l => l.stage === s)[n])), at2); await p.waitForTimeout(2200);
      if (name === '2-aim') { await p.mouse.move(210, 560); await p.mouse.down(); await p.mouse.move(130, 610, { steps: 4 }); await p.waitForTimeout(300); await shoot(i, name, col); await p.mouse.up(); await p.waitForTimeout(100); continue; }
      await g.evaluate(`(() => { const at = ${at}; (${fn})(__game.w); })()`);
      if (until === 'card') { await g.waitForFunction(() => __game.mode === 'card', null, { timeout: 15000 }); await p.waitForTimeout(700); }
      else if (until) { await g.evaluate(`new Promise(r => { const f = () => { const w = __game.w; if ((${until})(w)) { window.__raf = requestAnimationFrame; window.requestAnimationFrame = c => { window.__held = c; return 0; }; r(); } else setTimeout(f, 4); }; f(); setTimeout(r, 4000); })`); await p.waitForTimeout(60); }
      else await p.waitForTimeout(1300);
      await shoot(i, name, col);
      await g.evaluate(() => { if (window.__raf) { window.requestAnimationFrame = __raf; __raf = null; if (window.__held) requestAnimationFrame(__held); } });
    }
    await ctx.close();
    // フィーチャーグラフィック: 左にタイトル、右に雪だるま (右から読む言語は逆)
    const c2 = await b.newContext({ viewport: { width: 1024, height: 500 }, locale: code }), q = await c2.newPage(); await q.goto(url); await q.waitForSelector('#title:not([hidden])');
    await q.evaluate(code => {
      const rtl = /^(ar|ur)/.test(code), h = document.querySelector('h1'); document.querySelector('#title nav').hidden = true;
      Object.assign(h.style, { position: 'absolute', [rtl ? 'right' : 'left']: '60px', width: '600px', margin: 0, maxWidth: 'none', lineHeight: code === 'ur' ? 1.6 : 1.25 });
      let z = 100; do h.style.fontSize = z + 'px'; while ((h.offsetHeight > 300 || h.scrollWidth > 600) && --z > 30);
      h.style.top = (230 - h.offsetHeight / 2) + 'px';
      const d = Draw.scene; Draw.scene = (c, V, w, S) => { S.cam.ax = rtl ? 0.2 : 0.8; d(c, V, w, S); };
    }, code);
    await q.waitForTimeout(400); await q.screenshot({ path: path.join(dir, 'feature-graphic.png') }); await c2.close(); console.log('ok', code);
  };
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(todo.shift()); }));
  fs.copyFileSync(path.join(root, 'docs/store/icon-512.png'), path.join(root, 'docs/store/play/icon-512.png'));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

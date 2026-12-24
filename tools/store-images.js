// アイコン・起動画面・ストア用画像をゲームの絵から作る。
// node tools/store-images.js   (playwright が必要。作った assets/ から android/ の各サイズは tools/android-res.py)
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs');
const root = path.join(__dirname, '..'), P = f => path.join(root, f);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const PHONE = { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true };   // 1080 × 1920
// 場面: [名前, コース (ステージ, 何番目), 準備, 撮るまでの待ち]
const SHOTS = [
  ['2-jump', [2, 0], w => { w.ball.r = 24; w.ball.x = 1070; w.ball.y = Phys.heightAt(w.course, 1070) - 40; Phys.shoot(w, -0.4, 1); w.ball.vx = 520; w.ball.vy = -430; }, 520],
  ['3-break', [0, 1], w => { w.ball.r = 31; w.ball.x = 820; w.ball.y = Phys.heightAt(w.course, 820) - 32; Phys.shoot(w, 0, 1); w.ball.vx = 760; }, 440],
  ['4-village', [3, 0], w => { w.ball.r = 17; w.ball.x = 880; w.ball.y = Phys.heightAt(w.course, 880) - 17; }, 1500],
  ['5-castle', [5, 0], w => { w.ball.r = 22; w.ball.x = 905; w.ball.y = Phys.heightAt(w.course, 905) - 60; Phys.shoot(w, 0, 0.1); }, 620],
  ['6-complete', [0, 0], w => { w.ball.r = 27; w.ball.x = w.goal.x - 90; w.ball.y = w.goal.y; Phys.shoot(w, -0.2, 0.6); }, 3000]
];
(async () => {
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  fs.mkdirSync(P('assets'), { recursive: true }); fs.mkdirSync(P('docs/store'), { recursive: true });
  const open = async o => { const p = await (await b.newContext(o)).newPage(); await p.goto(url); await p.waitForSelector('#title:not([hidden])'); return p; };

  // アイコンと起動画面
  const a = await open({ viewport: { width: 400, height: 400 } });
  const art = (file, size, o) => a.evaluate(([size, o]) => {
    const e = document.createElement('canvas'); e.width = e.height = size; const c = e.getContext('2d'), k = size / 1024; c.scale(k, k);
    if (o.bg) {
      const g = c.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#2f8fd6'); g.addColorStop(1, '#a9dcf6'); c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
      if (o.hill) { c.fillStyle = '#7fb9df'; c.beginPath(); c.moveTo(0, 700); c.quadraticCurveTo(250, 470, 560, 690); c.quadraticCurveTo(800, 560, 1024, 680); c.lineTo(1024, 1024); c.lineTo(0, 1024); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 850); c.quadraticCurveTo(512, 780, 1024, 850); c.lineTo(1024, 1024); c.lineTo(0, 1024); c.fill(); }
    }
    if (o.man) { c.translate(512, o.y); c.scale(o.man, o.man); Draw.snowman(c, 0, 0, 99, { r: 31, rot: 0, shape: new Array(24).fill(1) }, 1.35, { x: 0, y: 0 }); }
    return e.toDataURL('image/png');
  }, [size, o]).then(d => fs.writeFileSync(P(file), Buffer.from(d.split(',')[1], 'base64')));
  await art('assets/icon-only.png', 1024, { bg: 1, hill: 1, man: 5.2, y: 950 });
  await art('assets/icon-background.png', 1024, { bg: 1, hill: 1 });
  await art('assets/icon-foreground.png', 1024, { man: 3.5, y: 815 });
  await art('assets/splash.png', 2732, { bg: 1, man: 1.5, y: 640 });
  await art('docs/store/icon-512.png', 512, { bg: 1, hill: 1, man: 5.2, y: 950 });

  await Promise.all(['ja', 'en'].map(async lang => {
    const g = await open({ viewport: { width: 1024, height: 500 }, locale: lang });
    await g.evaluate(() => { document.querySelector('#title nav').hidden = true; Object.assign(document.querySelector('h1').style, { position: 'absolute', left: '40px', top: '120px', width: '600px', fontSize: '92px', margin: 0 }); const d = Draw.scene; Draw.scene = (c, V, w, S) => { S.cam.ax = 0.8; d(c, V, w, S); }; });
    await g.waitForTimeout(400); await g.screenshot({ path: P(`docs/store/feature-graphic-${lang}.png`) });
    const p = await open({ ...PHONE, locale: lang });
    await p.waitForTimeout(400); await p.screenshot({ path: P(`docs/store/${lang}-1-title.png`) });
    for (const [name, i, fn, ms] of SHOTS) {
      await p.evaluate(([s, n]) => __game.start(LEVELS.indexOf(LEVELS.filter(l => l.stage === s)[n])), i); await p.waitForTimeout(2300);
      await p.evaluate(`(${fn})(__game.w)`); if (name[0] === '6') await p.evaluate(() => { document.getElementById('tip').hidden = true; }); await p.waitForTimeout(ms); await p.screenshot({ path: P(`docs/store/${lang}-${name}.png`) });
    }
  }));
  await b.close(); srv.close();
})();

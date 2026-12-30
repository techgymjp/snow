// シェア用画像 og.png (1200×630) を作る。全言語で共通に使うので、文字や画面表示は入れない。
// node tools/og-image.js   (playwright が必要)
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('file://' + path.join(__dirname, '../index.html')); await p.waitForSelector('#title:not([hidden])');
  await p.addStyleTag({ content: 'body>*:not(#cv){display:none!important}' });
  await p.evaluate(() => {
    const scene = Draw.scene, INK = '#17324d', one = new Array(24).fill(1);
    Draw.scene = (c, V, w, S) => {
      Object.assign(S.cam, { x: w.goal.x, y: Phys.heightAt(w.course, w.goal.x), z: 3.1, ax: 0.6, ay: 548 / 630 }); S.now = 2.75; V.flakes = 30;
      const gy = 548, coins = w.coins; w.coins = [];
      scene(c, V, w, S); w.coins = coins;
      // 旗と穴
      c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK;
      const fx = 1035; c.fillStyle = INK; c.beginPath(); c.ellipse(fx, gy + 14, 50, 13, 0, 0, 7); c.fill();
      c.lineWidth = 18; c.beginPath(); c.moveTo(fx, gy + 12); c.lineTo(fx, gy - 330); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 8; c.stroke();
      c.strokeStyle = INK; c.lineWidth = 8; c.fillStyle = '#e2383f'; c.beginPath(); c.moveTo(fx + 6, gy - 330); c.quadraticCurveTo(fx + 70, gy - 325, fx + 128, gy - 280); c.quadraticCurveTo(fx + 60, gy - 262, fx + 6, gy - 226); c.closePath(); c.fill(); c.stroke();
      // 飛んでくる雪玉の軌跡とコイン
      const at = t => [40 + 330 * t, gy - 40 - 640 * t + 330 * t * t];
      for (let i = 0; i < 16; i++) { const t = i / 16, [x, y] = at(t); c.globalAlpha = 0.15 + t * 0.6; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 6 + 26 * t, 0, 7); c.fill(); }
      c.globalAlpha = 1;
      for (const [x, y, s] of [[70, 130, 1], [165, 75, 0.65], [285, 330, 0.85]]) { c.fillStyle = '#ffc928'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.ellipse(x, y, 30 * s, 30, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff3b8'; c.fillRect(x - 5 * s, y - 15, 10 * s, 30); }
      const [bx, by] = at(1); c.save(); c.translate(bx, by); c.scale(3, 3); Draw.snowball(c, 0, 0, { shape: one, rot: 0.6 }, 20); c.restore();
    };
  });
  await p.waitForTimeout(500); await p.screenshot({ path: path.join(__dirname, '../og.png') }); await b.close();
})();

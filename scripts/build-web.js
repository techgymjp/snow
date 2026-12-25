// アプリに同梱する Web ファイルを www/ にコピーする
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'www'), app = process.env.APP_BUILD === '1';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const item of ['index.html', 'style.css', 'icon.svg', 'src']) fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });

// アプリには、Web 版だけの部分 (撮影・動作確認用の window.__game) を入れない
if (app) {
  const file = path.join(out, 'src/main.js'), before = fs.readFileSync(file, 'utf8');
  const after = before.replace(/[ \t]*\/\/ web-only:start[\s\S]*?\/\/ web-only:end\n?/g, '');
  if (after === before || /__game|web-only/.test(after)) { console.error('main.js の web-only を取り除けません'); process.exit(1); }
  fs.writeFileSync(file, after);
  // Google Play へのリンクも Web 版だけ
  const page = path.join(out, 'index.html'), html = fs.readFileSync(page, 'utf8').replace(/[ \t]*<!-- web-only:start -->[\s\S]*?<!-- web-only:end -->\n?/g, '');
  if (/web-only|play\.google\.com/.test(html)) { console.error('index.html の web-only を取り除けません'); process.exit(1); }
  fs.writeFileSync(page, html);
}
// Google Play 用のビルドでだけ本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
fs.writeFileSync(path.join(out, 'src/ads-config.js'), `// ビルド時に生成\nwindow.AD_MODE = '${mode}';\n`);
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || require('../package.json').version} (build ${process.env.VERSION_CODE})` : 'dev';
fs.writeFileSync(path.join(out, 'src/build-info.js'), `// ビルド時に生成\nwindow.APP_VERSION = '${version}';\n`);
console.log(`built www/ (${app ? 'app' : 'web'}, ads: ${mode}, version: ${version})`);

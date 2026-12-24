// docs/store/listings/<言語>.txt (1行目=アプリ名, 2行目=簡単な説明, 3行目から=詳しい説明) から listings.json を作り、文字数と用語を確かめる。
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '../docs/store/listings');
const { L } = require('../src/i18n.js'), out = {}; let bad = 0;
const NG = /無料|No\.? ?1|ベスト ?ゲーム|\bfree\b|gratis|gratuit|grátis|kostenlos|бесплат|무료|免費|miễn phí|ücretsiz|ฟรี|مجان|मुफ़्त|ফ্রি|مفت|\bbure\b|இலவச|\p{Extended_Pictographic}/iu;
const key = c => c === 'zh-TW' ? 'zh-Hant' : c.split('-')[0];
for (const f of fs.readdirSync(D).filter(f => f.endsWith('.txt')).sort()) {
  const c = f.slice(0, -4), [title, short, ...r] = fs.readFileSync(path.join(D, f), 'utf8').trim().split('\n'), full = r.join('\n').trim(), g = L[key(c)];
  const e = [];
  if (title.length > 30) e.push('アプリ名'); if (short.length > 80) e.push('簡単な説明'); if (full.length < 3000 || full.length > 4000) e.push('詳しい説明');
  if (!title.includes(g.title)) e.push('ゲーム内のタイトルと違う');
  for (let i = 0; i < 6; i++) if (!full.includes(g['s' + i])) e.push('ステージ名 ' + g['s' + i]);
  const m = (title + short + full).match(NG); if (m) e.push('使えない言葉 ' + m[0]);
  console.log(c.padEnd(6), title.length, short.length, full.length, e.join(' / ')); bad += e.length;
  out[c] = { title, short, full };
}
fs.writeFileSync(path.join(D, 'listings.json'), JSON.stringify(out, null, 1) + '\n');
console.log(Object.keys(out).length, '言語', bad ? '要修正 ' + bad : 'OK'); process.exitCode = bad ? 1 : 0;

# 雪だるまゴルフ / Snowman Golf

雪玉を引っぱって打ち、胴体だけの雪だるまに「頭」を届けるゲーム。4ステージ・9コース、20言語対応。

遊ぶ: https://techgymjp.github.io/snow/

ライブラリもビルドも不要です。`index.html` を開けば動きます。

| ファイル | 内容 |
|---|---|
| `src/levels.js` | コース定義 (地形・仕掛け・コイン・規定打数) |
| `src/physics.js` | 物理と勝敗・得点 |
| `src/render.js` | 描画 |
| `src/audio.js` | 効果音とBGM (起動時に波形を生成) |
| `src/i18n.js` | 翻訳 |
| `src/main.js` | 入力・画面・進行 |
| `tools/check.js` | 自動プレイで全コースがクリア可能か確認 |

コースや物理を変えたら `node tools/check.js` を実行してください。

# 雪だるまゴルフ / Snowman Golf

雪玉を引っぱって打ち、胴体だけの雪だるまに「頭」を届けるゲーム。6ステージ・24コース、20言語対応。

遊ぶ: https://techgymjp.github.io/snow/ ・Android 版: https://play.google.com/store/apps/details?id=jp.techgym.snow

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

コースや物理を変えたら `node tools/check.js` (コース番号を付ければそれだけ) を実行してください。

## Android アプリ

[Capacitor](https://capacitorjs.com/) でゲームのファイルをアプリに同梱しています (オフラインで遊べます)。構成は techgymjp/jet-fighter の `docs/ANDROID_PORTING.md` と同じです。

- パッケージ名: `jp.techgym.snow` / 縦画面固定・全画面
- 動作確認用 APK (テスト広告): [リリース画面](https://github.com/techgymjp/snow/releases/tag/android-latest) ・ [APK 直接](https://github.com/techgymjp/snow/releases/latest/download/snow.apk)

![リリース画面の QR コード](docs/apk-qr.png)

- 戻るボタン: プレイ中は一時停止、一時停止中は再開、遊び方・ステージ選択ではタイトルへ、タイトルと結果画面ではアプリを終了
- 広告 (`src/ads.js`)
  - バナー: タイトル・遊び方・一時停止・結果画面の下
  - 全画面: プレイ開始、タイトルへ戻る、再開、もう一度、つぎへ のたびに毎回
  - リワード: 失敗したとき、広告を見ると1打前からやり直せる (1ゲーム5回まで。回数は結果画面とシェア文に出る)
- AdMob の本番 ID: アプリ ID は `android/app/src/main/res/values/strings.xml` の `admob_app_id`、広告ユニット ID は `src/ads.js` の `production` (3種類とも設定済み)
- ビルドは GitHub Actions (`.github/workflows/android.yml`)。`main` への push で APK を Release に載せ、署名鍵の Secrets があれば Google Play 用の AAB も作る
- 手元で確認: `npm install` → `npm run android:sync` → `npm run android:open`
- アイコンの作り直し: `node tools/store-images.js` → `python3 tools/android-res.py`
- シェア用画像 (文字なし・全言語共通) の作り直し: `node tools/og-image.js`
- ストアの掲載文と画像: [docs/store/listing.md](docs/store/listing.md)

## ライセンス

著作権はテックジム株式会社に帰属します (All rights reserved)。許可のない複製・改変・再配布・公開・販売を禁止します。テックジムの受講生が学習目的で複製・改変することは許可します (商用利用は不可)。詳しくは [LICENSE](LICENSE) を見てください。

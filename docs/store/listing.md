# Google Play ストア掲載情報

20言語ぶんの掲載文と画像を、techgymjp/play-publisher の Actions で Google Play に登録します。既定の言語は日本語です。

- パッケージ名: `jp.techgym.snow` / カテゴリ: ゲーム ＞ カジュアル
- プライバシーポリシー: 日本語 https://techgym.jp/privacy-policy/ ・英語 https://techgym.jp/privacy-policy-en/

| 内容 | 置き場所 | 直したあと |
| --- | --- | --- |
| 掲載文 (アプリ名 30・簡単な説明 80・詳しい説明 3000〜4000 字) | `listings/<言語コード>.txt` | `node tools/store-text.js` で文字数と用語を確かめ、`listings/listings.json` を作る |
| スクリーンショットの見出し | `listings/captions.json` | `node tools/store-shots.js` |
| スクリーンショット 8 枚・フィーチャーグラフィック | `play/<言語コード>/` | `node tools/store-shots.js` がゲームを動かして撮る (言語コードを付ければその言語だけ) |
| アイコン | `play/icon-512.png` | `node tools/store-images.js` のあと `store-shots.js` |
| リリースノート | `release-notes.json` | |

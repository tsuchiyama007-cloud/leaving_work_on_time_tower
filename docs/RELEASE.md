# 公開の手順（Phase 5）

## 公開前に決めること（公開後は変更できない／しにくいもの）

1. **アプリ ID**：今は `com.teijitower.app`（`app.json` の `ios.bundleIdentifier`・`android.package`）。
   自分のドメインや名前を使った ID（例：`jp.example.teijitower`）にしたい場合は、**最初の提出の前に**変えてください。
2. **アプリ名**：`app.json` の `name`。
3. **バージョン**：`app.json` の `version` を `1.0.0` などにします（ビルド番号・versionCode は Actions が自動で増やします）。
4. **プライバシーポリシー**：`src/data/privacy-policy.json` の【運営者名】【お問い合わせ先】を書き換え、main に push（PWA と一緒に `privacy.html` が公開されます）。
5. **ランキングサーバー**：README の「オンライン（ランキング）の準備」を済ませ、`API_URL` を登録してからストア用のビルドを作ります。

## Google Play

1. Google Play Console のデベロッパーアカウントを作る（登録料が必要。個人の場合は本人確認があります）。
2. README の「Android の署名鍵」の Secrets を登録し、Actions「Build Android」で AAB を作る。
3. Play Console でアプリを作成 →「ストアの設定」に `docs/store/listing-ja.md` の文章、`docs/store/` の画像を登録。
   - アイコン：`docs/store/icon-512.png`（512 × 512）
   - フィーチャーグラフィック：`docs/store/feature-graphic.png`（1024 × 500）
   - スクリーンショット：`docs/store/screenshots/android-*.png`
4. 「アプリのコンテンツ」で、プライバシーポリシー URL・広告（なし）・データ セーフティ（`docs/store/data-declarations.md`）・対象年齢・コンテンツのレーティングを回答。
5. まず **内部テスト** トラックに AAB をアップロードして実機確認（`docs/TESTING.md`）。個人のデベロッパーアカウントの場合、製品版の公開前にクローズドテストの条件が課されることがあるので、Play Console の案内に従ってください。
6. 問題がなければ製品版へ。

## App Store

1. Apple Developer Program に登録（年会費が必要）。
2. README の「iPhone 版の署名」を済ませ、Actions「Build iOS」で IPA を作り TestFlight へ（API キーの Secrets を登録すると自動アップロード）。
3. App Store Connect でアプリを作成 → `docs/store/listing-ja.md` の文章、`docs/store/screenshots/iphone-6.9-*.png`（1320 × 2868）・`iphone-6.3-*.png`（1206 × 2622）を登録。
4. 「App のプライバシー」を `docs/store/data-declarations.md` のとおりに回答。年齢区分の質問票に回答。
5. TestFlight で実機確認（`docs/TESTING.md`）→ 審査に提出（審査メモは listing-ja.md にあります）。

## 広告について

**広告なしで公開します**（2026-12-14 に決定）。ストアの質問票では「広告を含む：いいえ」と回答してください。
あとで広告を入れる場合は、プライバシーポリシー・データの申告・（iPhone の）トラッキング許可の扱いもあわせて更新が必要です。

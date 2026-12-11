# 開発の約束（AI・人の共通）

- ゲーム仕様の正本は `docs/GAME_SPEC.md`、進め方は `docs/MASTER_PROMPT.md`。
- 指示書は Unity 前提なので、Expo での読み替えと仕様との違いは `SPEC_NOTES.md` に記録する。仕様を変えるときは案と理由を出して承認をもらってから。
- `npx expo install <パッケージ>` で追加する（SDK に合う版が入る）。Expo は版ごとに API が変わるので、`package.json` の expo の版に合ったドキュメント（https://docs.expo.dev/versions/v58.0.0/）を確認する。
- 画面遷移は App.tsx の簡単な状態管理（Expo Router は使っていない）。
- ゲームロジックは `src/game/`（画面・入力・描画に依存しない純粋な TypeScript）。数値は `src/data/` に置く。
- 乱数は `src/game/rng.ts`（シード付き）を使い、ロジックで Math.random を使わない。
- `ios/`・`android/` は自動生成なので手で作らない・編集しない。ネイティブ設定は app.json と `plugins/` で行う。
- 作業の最後に `npm run typecheck` と `npm test` を通す。

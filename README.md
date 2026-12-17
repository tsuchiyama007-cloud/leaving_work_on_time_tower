# 定時退社タワー

ブラック企業「株式会社ブラック」から定時退社を目指す、縦スクロールのドタバタアクション・シューティングです。
Expo（React Native）で作っていて、1つのソースから **ブラウザ（PWA）・Android・iPhone** の3つを出力します。

現在の状態：**Phase 4（オンライン：ランキング）**。最速退社・ハイスコア・週間・キャラクター別・デイリーのランキング（Cloudflare Workers + D1。サーバー側で記録を検証、オフライン時は送信待ち）を追加。
以下は Phase 3 までの内容：Phase 2 までの内容（シード付きのランダムステージ、分岐ルート、4種類のゴール、社長ボス、アイテム、残業ゲージ、社内イベント、効果音）に加えて、
コインと経験値の保存、キャラクター4人（それぞれの特殊能力）、スキン、実績、称号、図鑑、デイリーチャレンジ（オフライン）まで。

## 開発環境

| 項目 | 版 |
|---|---|
| Expo SDK | 58（React Native 0.88 / React 19.3） |
| Node.js | 22 |
| 描画 | スマホ：@shopify/react-native-skia ／ ブラウザ：HTML Canvas |
| テスト | Jest（jest-expo） |
| ビルド | GitHub Actions（PWA → GitHub Pages、Android → APK / AAB、iPhone → シミュレーター用・IPA） |

## はじめに（GitHub に置く）

1. GitHub で新しいリポジトリを作ります（例：`teiji-tower`。公開・非公開どちらでも可）。
2. このフォルダで次を実行して push します（コミット履歴は作成済みです）。

   ```bash
   git remote add origin https://github.com/<ユーザー名>/teiji-tower.git
   git push -u origin main
   ```

3. **Settings → Pages → Source** を「**GitHub Actions**」にします（PWA の公開に必要）。
4. **Actions** タブで「Deploy PWA」と「Build Android」が動いていることを確認します。
   最初の「Deploy PWA」は Pages の設定前に動いて失敗することがあります。その場合は Actions 画面から「Re-run」してください。

## ブラウザで試す

- **公開版：** `https://<ユーザー名>.github.io/teiji-tower/`（main に push するたびに自動更新）
- **手元で：** `npm install` → `npm run web`
- スマホのブラウザで「ホーム画面に追加」すると、アプリのように全画面で遊べます。一度開けば電波がなくても起動します。
- パソコンでは、マウスのドラッグでも移動できます。キーボードなら ← → で移動、Space で攻撃、Shift で有給休暇、Esc で一時停止です。
- 効果音が鳴ります（ホーム画面・一時停止画面でオン・オフ）。

## スマホで試す

- **Android：** Actions の「Build Android」の実行結果から `teiji-tower-android-…` をダウンロードし、中の `.apk` をスマホに入れます（「提供元不明のアプリ」の許可が必要です）。
- **開発中にすぐ試す：** `npx expo start` → スマホの Expo Go アプリで QR コードを読み取ります。
- **iPhone：** Actions 画面で「Build iOS」を手動実行すると、シミュレーター用のアプリができます。実機や TestFlight には、下の「iPhone 版の署名」の準備が必要です。

## 遊び方

- 画面をドラッグ：左右に移動（ボタン以外ならどこでも）
- 右下の「書類投げ」ボタン：押している間、書類を連射
- その左の「有給休暇」ボタン：2秒間無敵（クールダウン12秒。残り秒数がボタンに出ます）
- 壊せるもの：営業マン・電話・コピー機・鬼上司・部長・終電を逃した上司・白い書類の山（小）・残業時計。壊せないもの：土台付きの大きな書類の山・デスク・回転イス・レーザー（避けます）。
- 画面端の「！」は横から何かが飛んでくる予告、赤い帯はビームの予告、影は物が落ちてくる予告です。
- 途中の分岐では、看板の下を通るときに左右どちらにいるかでルートが決まります（安全・危険・報酬）。
- 残業ゲージが 100 になると「強制残業モード」で敵が増えます。定時退社許可証で減らせます。
- ゴールは毎回4種類から選ばれます：屋上ヘリ（ヘリポートに1秒乗る）、タイムカード（端末に触れる）、社長撃破（ボスを倒す）、窓から緊急脱出（パラシュートを拾って窓へ）。
- HP（♥）が 0 になるとゲームオーバーです。ゲームオーバーでも、拾ったコイン・経験値・図鑑・実績の進み具合は残ります。
- コインでキャラクターとスキンを解放できます（ホーム →「キャラクター」）。図鑑・実績・称号はホーム →「コレクション」。
- デイリーチャレンジは、その日（日本時間）は誰でも同じステージ・同じゴールで、新人社員で挑戦します。
- ホーム →「🎬 あらすじ＆チュートリアル」：無駄に壮大な BGM とナレーションのあらすじ（約 33 秒）のあと、操作・敵・障害物・アイテム・ゴールを紹介するチュートリアル（6 ページ）。どちらも「スキップ」で飛ばせます。サウンドがオフのときは字幕だけで進みます。
- **人物のリアクション**：上司・社長・部長・同僚・取引先・終電を逃した上司が出てきたり、攻撃したり、倒されたりした瞬間だけ、リアル調の顔が画面いっぱいに出てセリフを叫びます。最初の一瞬は画面中央に大きく、そのあと小さくなって画面の上に移り、セリフを読み終えられるまで（1.2〜2.6 秒）残ります。表示中も操作できます。
  - 部長：画面の上から書類の束を扇形に投げてくる。束と束の間をすり抜ける。
  - 終電を逃した上司：ダメージはないが、触れるとすがりつかれて 1 秒動けない。撃てば倒せる。
  - 同僚（社内イベント）：助けてくれる（敵が 3 秒止まる）か、裏切る（鬼上司が来る）か、助けるふりをして裏切るか。
  - 取引先からの電話（社内イベント）：電話の間は左右の動きが遅くなる。
  - ごくまれに、珍しい人物や珍しいセリフが出ます。見たものは図鑑の「レア演出」に登録されます。人物ごとの遭遇記録は図鑑の「人物」で見られます。
- ホーム →「設定」：サウンド・振動・左右操作の感度・フレームレート表示、プライバシーポリシー、ランキングのデータの削除。
- Android の戻るボタン：プレイ中は一時停止／再開、ほかの画面ではホームへ戻ります。アプリから離れると自動で一時停止します。

## 公開（ストア）の準備

- 手順：[docs/RELEASE.md](docs/RELEASE.md)
- 実機テストのチェックリスト：[docs/TESTING.md](docs/TESTING.md)
- ストアの説明文・キーワード：[docs/store/listing-ja.md](docs/store/listing-ja.md)
- データの申告（App のプライバシー／データ セーフティ）：[docs/store/data-declarations.md](docs/store/data-declarations.md)
- 画像：`docs/store/`（アイコン 512、フィーチャーグラフィック 1024×500、スクリーンショット iPhone 6.9″・6.3″・Android）
- プライバシーポリシー：`src/data/privacy-policy.json`（アプリ内の画面と、PWA と一緒に公開される `privacy.html` の両方に使われます）。**【運営者名】【お問い合わせ先】を書き換えてから公開してください。**

## 開発のしかた

```bash
npm install
npm run web         # ブラウザで動かす
npx expo start      # スマホの Expo Go で動かす
npm run typecheck   # 型チェック
npm test            # 自動テスト
npm run build:pwa   # PWA を dist/ に書き出す
```

### フォルダ構成

```
App.tsx                   画面の切り替え（ホーム → ゲーム → リザルト）
src/game/                 ゲームロジック（画面に依存しない純粋な TypeScript）
  world.ts                1プレイ分の世界（RunManager の役割）
  stateMachine.ts         状態遷移（Ready / Playing / Paused / Cleared / GameOver）
  player.ts               左右移動・HP・無敵時間・シールド
  projectiles.ts          通常攻撃（書類投げ）
  ability.ts              特殊能力（有給休暇）
  enemies.ts obstacles.ts 敵・障害物の動き
  enemyShots.ts           敵の攻撃（紙弾・ビーム・書類の雨・机）
  items.ts overtime.ts    アイテム・残業ゲージ
  events.ts               社内イベント
  goal.ts boss.ts         ゴール方式・社長ボス
  goalPicker.ts           ゴールの抽選・シード作成
  pool.ts rng.ts          オブジェクトプール・シード付き乱数
src/stage/                ステージ生成
  generator.ts            シードからステージを作る（StageGenerator）・安全な既定パターン
  validator.ts            生成結果の検証（StageValidator）
  runner.ts               距離に合わせて出現させる・分岐の選択
src/data/                 数値データ（キャラ・能力・スキン・武器・敵・障害物・アイテム・イベント・ゴール・ルート・ステージの部品・実績・称号・図鑑）
src/meta/                 やり込み要素の計算（報酬・経験値・実績・解放）とデイリー用シード
src/save/                 セーブデータ（バージョン・移行・破損時の復旧）
src/online/               ランキング：送信データの形・記録の検証（サーバーと共通）・通信・送信待ち
server/                   ランキングサーバー（Cloudflare Workers + D1。wrangler.toml・migrations/・src/）
src/reaction/             リアクション演出の進行（どの演出を出すか・重ねない・クールタイム）
src/generated/            自動生成ファイル（artManifest.ts：assets/art/ の素材一覧）
assets/art/               リアクション素材（人物・背景・小物。素材セットから切り出したもの）
art-source/               素材セットの原本（変更しない）
src/audio/                効果音
src/render/               描画（draw.ts が絵の中身。GameView がスマホ／ブラウザの描画先）
src/input/                入力（タッチ・マウス・キーボード → ゲームの入力に変換）
src/screens/ src/ui/      画面と UI 部品
__tests__/                自動テスト
public/ scripts/          PWA 用ファイルと書き出しスクリプト
plugins/                  Android のリリース署名設定
.github/workflows/        自動ビルド
docs/                     GAME_SPEC.md（仕様の正本）・MASTER_PROMPT.md（開発の指示書）
SPEC_NOTES.md             仕様との違い・仮決めの記録
```

### よくある追加のしかた

- **敵・障害物・アイテムの数値を変える：** `src/data/enemies.ts`・`obstacles.ts`・`items.ts`
- **ステージの部品を増やす：** `src/data/sections.ts` に1件足す（1つずつは必ず通れるように作る。つないだ結果は自動で検証される）。
  配置が変わるので、`src/stage/types.ts` の `GENERATOR_VERSION` を上げる。
- **イベント・ゴール・ルートの数値：** `src/data/events.ts`・`goals.ts`・`routes.ts`・`boss.ts`
- **見た目を画像に差し替える：** `src/render/draw.ts` の各 `draw…` 関数を置き換える（当たり判定はデータの `hitbox` なので影響しない）
- **効果音を差し替える：** `assets/sounds/` の同じ名前のファイルを置き換える

### リアクション演出（素材・イベント・演出の追加）

**素材の置き場所**（ファイル名は英語。内容が分かる名前にする）

```
assets/art/Characters/Boss/ President/ DepartmentManager/ Coworker/ Client/ ExhaustedBoss/ Extra/   人物（透過 PNG）
assets/art/Effects/Background/ Impact/ Reaction/ ScreenFlash/                                       背景・集中線など
assets/art/UI/Icons/ Items/ Stamps/                                                                 小物・スタンプ
```

1. **素材を足す・差し替える**：PNG を上のフォルダに置き、`npm run art` を実行する（`src/generated/artManifest.ts` が作り直される）。
   同じ名前のファイルを置き換えるだけなら、`npm run art` は大きさが変わったときだけでよい。
   - 素材セット（`art-source/teiji_taisha_reaction_set.png`）から切り出し直すときは `python3 scripts/cut-art.py`（`pip install "rembg[cpu]" pillow numpy` が必要。背景除去は rembg）。座標は同じファイルの中にある。
   - 人物は背景を透過にし、下端（胸元）をなめらかに消している。顔・髪・服が欠けていないかは、`npm run web` で実際に出して確かめる。
2. **演出を足す・変える**：`src/data/reactions.ts` に1件足す。主な項目：
   - `on`／`ids`：きっかけの出来事（`enemyAppeared`＋`['bucho']` なら「部長が現れたとき」）。出来事の一覧は `src/game/types.ts` の `GameEventType`
   - `image`（または `images` から抽選）・`overlay`（スタンプなど）・`background`：素材の場所（`Characters/Boss/boss_angry` のように拡張子なし）
   - `lines`：セリフ（`weight` で出やすさ、`rareId` を付けると珍しいセリフとして図鑑に登録）
   - `chance`：起きる確率、`duration`：表示時間（0.3〜0.8 秒）、`pause`：ゲームを止める時間（0 なら止めない）
   - `priority`：表示中の演出に割り込めるか（3 は必ず出る）、`cooldown`：同じ演出をもう一度出すまでの秒数、`shake`：揺れ、`sound`：効果音
   - 全体の表示時間・演出どうしの間隔・画像の最大サイズは `REACTION_TIMING`
   - レア演出・珍しいセリフを足したら、`RARE_REACTIONS`（図鑑の説明）にも1件足す
3. **素材が見つからないとき**：一覧にない素材を指していても、その画像を出さずにセリフだけで続ける（エラーで止まらない）。
   自動テストが「演出が使う素材がすべてそろっているか」を確かめるので、`npm test` で気づける。
4. **新しい出来事をきっかけにしたい**：`src/game/world.ts` で `this.emit('出来事', x, y, 'id')` を呼ぶ（`GameEventType` にも足す）。
   ゲームの結果に関わる抽選（同僚が協力するか裏切るか、など）はシードの乱数で、演出の抽選（セリフ・レア演出）は表示用の乱数で行う。
5. **長さを変える**：`REACTION_TIMING` の `readBase`（基本の秒数）・`readPerChar`（1文字あたり）・`maxDuration`（上限）。中央に大きく出す時間は各演出の `duration`。
6. **人物を足す**：`src/data/people.ts`（図鑑の「人物」・遭遇記録の項目）。実績は `src/data/achievements.ts` と `src/meta/progress.ts`。

### あらすじ＆チュートリアル（台本・音声の作り直し）

- 台本（字幕と読み上げ）：`src/data/story.json`。チュートリアルの本文と背景：`src/data/tutorial.ts`。場面の絵：`src/screens/StoryScreen.tsx` の `Scene`。
- チュートリアルの敵・障害物・アイテムの横の絵は、ゲームと同じ描画（`src/render/draw.ts` の `drawPreview`）で描いている（`src/ui/SpritePreview.tsx`）。ゲームの絵を変えれば、チュートリアルの絵も自動で変わる。行に絵を付けるには `tutorial.ts` の `sprite`（例：`enemy('salesman')`）。
- 台本を変えたら、音声と時刻表を作り直す：`pip install pyopenjtalk numpy`（ffmpeg も必要）のあと `python3 scripts/make-story-audio.py`。
  `assets/story/*.mp3` と `src/generated/storyTimeline.json`（場面の切り替え時刻）が書き換わる。
- 声は Open JTalk と HTS Voice「Mei」（© 2009-2013 名古屋工業大学、CC BY 3.0）で合成し、低くして重ね、残響を付けている。クレジットは設定画面に表示している。BGM は合成音で、素材は使っていない。
- 本物の声優・作曲家の音に差し替えるときは、同じファイル名の mp3 を置き、時刻表（`storyTimeline.json` の各場面の start・end）を合わせる。

### 自動テスト

`npm test` で、次のようなことを確かめます（約 1 分）。

- 移動・攻撃・被弾・無敵時間・状態遷移・再挑戦などの基本動作
- 同じシードなら同じステージ・同じ結果になる／シードが違えばステージが変わる
- 600 ステージが検証に通る／検証に失敗し続けたら既定パターンに切り替わる／避けられない配置を検出できる
- 能力・アイテム・残業ゲージ・イベント・4種類のゴール・ボスの攻撃（必ず予告がある・隙間がある）
- 部長・終電を逃した上司・同僚・取引先の動き（束の間を通れる／捕まってもダメージはない／同僚の結果はシードで決まる／電話中は遅くなる）、それらが入ったステージも回避ボットがクリアできる
- リアクション演出：重ねない・クールタイム・割り込み・確率・素材がなくても止まらない・使う素材がすべてそろっている、遭遇記録・実績・図鑑の登録
- 回避ボット（`__tests__/bot.ts`）で、20 シード × 4 ゴール × 3 種類の画面比率をすべてクリアできる。4 キャラクターすべてで全ゴールをクリアできる
- セーブデータの保存・読み込み・破損からの復旧・古い形式の移行、報酬・実績・解放・デイリーの計算
- 記録の検証（正しいプレイを誤って弾かない・改ざんを保留／拒否する）、ランキングサーバー（メモリ上の SQLite で API を通しで確認）、オフライン時の送信待ちと再送

## オンライン（ランキング）の準備

ランキングのサーバーは **Cloudflare Workers + D1**（無料枠）で動きます。設定するまでは、アプリはオンライン機能なしで動きます（ランキングのボタンは「準備中」）。

1. **Cloudflare のアカウント**を作り、ダッシュボードで **Workers & Pages** を一度開きます（初回は workers.dev のサブドメイン名を決める画面が出ます）。
   ダッシュボードの右側などに表示される **Account ID** を控えます。
2. **API トークン**を作ります：My Profile → API Tokens → Create Token →「Edit Cloudflare Workers」の **Use template**。
   テンプレートには **D1 の権限が入っていない**ので、Permissions の **+ Add more** で次の行を追加します。

   | 1つ目 | 2つ目 | 3つ目 |
   |---|---|---|
   | Account | D1 | Edit |

   Account Resources は自分のアカウント（Include → …'s Account）にして作成し、表示されたトークンを控えます（再表示できません）。
   作成済みのトークンに足りない場合は、一覧の「…」→ Edit で権限を追加して保存すれば、トークンの値はそのままで使えます。
   新しい画面（Policies が User policy／Account policy／Zone policy に分かれている画面）では、**Account policy の鉛筆アイコン**を押し、
   権限の一覧から **D1 Write** にチェックを入れて保存し、最後に **Update token** を押します。
3. GitHub の **Settings → Secrets and variables → Actions** で、次を登録します。

   | 種類 | 名前 | 中身 |
   |---|---|---|
   | Secret | `CLOUDFLARE_API_TOKEN` | 手順 2 のトークン |
   | Secret | `CLOUDFLARE_ACCOUNT_ID` | 手順 1 の Account ID |
   | Secret（任意） | `IP_SALT` | 適当な長い文字列（登録の回数制限のハッシュに使う） |

4. **Actions →「Setup server (first time)」→ Run workflow** を実行します。実行結果の Summary に表示された ID を、
   **Variables** に `D1_DATABASE_ID` として登録します。
5. **Actions →「Deploy server」→ Run workflow** を実行します。Summary に表示された URL（`https://teiji-tower-api.….workers.dev`）を、
   **Variables** に `API_URL` として登録します。
6. **「Deploy PWA」「Build Android」（必要なら「Build iOS」）を実行し直す**と、アプリがランキングにつながります。

以降は、main に push するたびにサーバーも自動で更新されます（`server/` か `src/` が変わったとき）。

**記録の確認・除外（管理）**：Cloudflare ダッシュボード → D1 → teiji-tower → Console で SQL を実行します。

```sql
-- 保留になった記録
SELECT id, player_id, reasons, goal, time_ms, score, created_at FROM runs WHERE verdict = 'held' ORDER BY created_at DESC LIMIT 50;
-- あるプレイヤーをランキングから外す
DELETE FROM bests WHERE player_id = 'プレイヤーID';
```

**手元でサーバーを動かす**（アカウントなしで試せます）：

```bash
cd server && npm install
npm run db:migrate:local
npm run dev                      # http://localhost:8787
# 別のターミナルで、アプリをこのサーバーにつなぐ
EXPO_PUBLIC_API_URL=http://localhost:8787 npm run web
```

## Android の署名鍵（Google Play に出すとき）

署名鍵を登録しないと、デバッグ鍵で署名します（APK は実機で試せますが、AAB は Google Play に出せません。ファイル名に `debugsigned` と付きます）。

1. アップロード鍵を作ります（JDK の `keytool` を使います。**作った鍵とパスワードはなくさないよう、安全な場所に保管**してください）。

   ```bash
   keytool -genkeypair -v -keystore upload-keystore.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

2. 鍵を文字にします。

   ```bash
   # Mac / Linux
   base64 -i upload-keystore.jks | tr -d '\n' > keystore-base64.txt
   # Windows（PowerShell）
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("upload-keystore.jks")) | Out-File -Encoding ascii keystore-base64.txt
   ```

3. GitHub の **Settings → Secrets and variables → Actions → New repository secret** で登録します。

   | 名前 | 中身 |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | `keystore-base64.txt` の中身 |
   | `ANDROID_KEYSTORE_PASSWORD` | キーストアのパスワード |
   | `ANDROID_KEY_ALIAS` | `upload`（上のコマンドの `-alias`） |
   | `ANDROID_KEY_PASSWORD` | 鍵のパスワード（キーストアと同じなら登録しなくてよい） |

通し番号（versionCode）は Actions の実行番号を使います。番号を飛ばしたいときは **Variables** に `VERSION_CODE_OFFSET` を登録します。

## iPhone 版の署名（実機・TestFlight で使うとき）

署名なしでも、シミュレーター用のビルドは毎回作られます（ビルドが通るかの確認用）。実機で動かしたり App Store に出したりするには、**Apple Developer Program（有料）** への登録が必要です。Mac がなくても、次の手順で準備できます。

1. 秘密鍵と証明書署名要求（CSR）を作ります（Windows は Git Bash などで `openssl` を使います）。

   ```bash
   openssl genrsa -out ios-dist.key 2048
   openssl req -new -key ios-dist.key -out ios-dist.csr -subj "/CN=teiji-tower"
   ```

2. [Apple Developer](https://developer.apple.com/account/) の **Certificates** で「Apple Distribution」証明書を作り、`ios-dist.csr` をアップロードして、できた `distribution.cer` をダウンロードします。
3. 証明書を `.p12` にまとめます（パスワードを決めて入力します）。

   ```bash
   openssl x509 -inform DER -in distribution.cer -out distribution.pem
   openssl pkcs12 -export -legacy -inkey ios-dist.key -in distribution.pem -out ios-dist.p12
   ```

4. **Identifiers** で App ID `com.teijitower.app` を登録し、**Profiles** で「App Store Connect」用のプロビジョニングプロファイルを作ってダウンロードします（`.mobileprovision`）。
5. `.p12` と `.mobileprovision` を、Android の手順2と同じ方法で base64 の文字にし、Secrets に登録します。

   | 名前 | 中身 |
   |---|---|
   | `IOS_CERTIFICATE_P12_BASE64` | `.p12` を base64 にしたもの |
   | `IOS_CERTIFICATE_PASSWORD` | `.p12` のパスワード |
   | `IOS_PROVISIONING_PROFILE_BASE64` | `.mobileprovision` を base64 にしたもの |
   | `IOS_TEAM_ID` | チーム ID（Apple Developer の Membership に表示される10文字） |

6. （任意）TestFlight へ自動でアップロードするには、App Store Connect の **Users and Access → Integrations** で API キーを作り、次も登録します。

   | 名前 | 中身 |
   |---|---|
   | `APPSTORE_API_KEY_ID` | キー ID |
   | `APPSTORE_API_ISSUER_ID` | Issuer ID |
   | `APPSTORE_API_KEY_P8_BASE64` | `AuthKey_…p8` を base64 にしたもの |

`.jks`・`.p12`・`.key`・`.p8`・`.mobileprovision` は `.gitignore` に入っているので、誤ってコミットされません。

## まだ確認できていないこと

- 実機（Android / iPhone）での動作確認は、まだ行っていません（操作感・難易度・効果音・振動・fps・メモリ・発熱）。手順は docs/TESTING.md にあります。
- ストアのスクリーンショットはブラウザ版から撮ったため、ホーム画面の最下部にパソコン用の操作説明（1 行）が入っています。実機版では表示されません。気になる場合は実機で撮り直してください。
- Android の最終ビルド（Gradle）と iPhone のビルド（Xcode）は、開発に使った環境では実行できないため、GitHub Actions での初回実行が最初の確認になります。Android・iPhone 用プロジェクトの自動生成（アプリ ID・署名設定・縦画面固定・権限）までは確認済みです。エラーが出たらログを共有してください。
- GitHub Pages 上での公開はまだ行っていません（サブパスでの配信・インストール可能・オフライン起動は手元のブラウザで確認済み）。

-- 定時退社タワー：ランキング用のテーブル

-- 匿名プレイヤー。合言葉（token）はハッシュだけを保存する
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- 送られてきた記録（保留・除外の判断のため、ok 以外も残す）
CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  client_run_id TEXT NOT NULL,
  verdict TEXT NOT NULL,          -- ok / held
  reasons TEXT NOT NULL,          -- 保留の理由（カンマ区切り）
  mode TEXT NOT NULL,
  goal TEXT NOT NULL,
  character TEXT NOT NULL,
  cleared INTEGER NOT NULL,
  time_ms INTEGER NOT NULL,
  score INTEGER NOT NULL,
  seed INTEGER NOT NULL,
  generator_version TEXT NOT NULL,
  app_version TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  UNIQUE (player_id, client_run_id)
);
CREATE INDEX runs_player_created ON runs (player_id, created_at);
CREATE INDEX runs_verdict ON runs (verdict, created_at);

-- ボードごとの各プレイヤーの最高記録（value は小さいほど上位）
CREATE TABLE bests (
  board TEXT NOT NULL,
  player_id TEXT NOT NULL,
  value INTEGER NOT NULL,
  run_id INTEGER NOT NULL,
  character TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (board, player_id)
);
CREATE INDEX bests_board_value ON bests (board, value);

-- 匿名登録の回数制限（IP アドレスそのものは保存せず、日ごとの鍵で作ったハッシュだけ）
CREATE TABLE signup_limits (
  key TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  count INTEGER NOT NULL
);

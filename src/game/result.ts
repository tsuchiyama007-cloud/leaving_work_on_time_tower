/**
 * 1プレイの結果（GAME_SPEC 12.1 の記録項目）。将来のランキング送信・保存でも同じ形を使う。
 */
export interface RunResult {
  cleared: boolean;
  /** プレイ時間（秒）。クリア時はクリアタイム。 */
  time: number;
  score: number;
  kills: number;
  obstaclesDestroyed: number;
  itemsCollected: number;
  /** 獲得コイン（Phase 3 で保存する）。 */
  coins: number;
  damageTaken: number;
  characterId: string;
  goalType: string;
  /** 通った分岐ルート。 */
  route: string | null;
  seed: number;
  generatorVersion: string;
  /** 生成検証に失敗して安全な既定パターンを使ったか。 */
  usedFallback: boolean;
  /** ステージ生成を試した回数（サーバーでの検証に使う）。 */
  generatorAttempts: number;
  /** 通常プレイかデイリーか。 */
  mode: 'normal' | 'daily';
  upgrades: string[];
  stats: RunStats;
  /** ISO 8601 形式の日時。 */
  playedAt: string;
  /** このプレイで見たレア演出（表示側で抽選するので、ロジックの結果とは別。図鑑の登録用）。 */
  reactionsSeen?: string[];
}

/** 実績・図鑑・報酬の計算に使う、1プレイの細かい記録。 */
export interface RunStats {
  /** 撃った弾の数（攻撃せずにクリア の判定）。 */
  shotsFired: number;
  /** 終了時の HP。 */
  hpLeft: number;
  /** 種類ごとの撃破数（敵）。 */
  defeated: Record<string, number>;
  /** 種類ごとの破壊数（障害物）。 */
  destroyed: Record<string, number>;
  /** 特殊能力の発動中に倒した敵の数。 */
  abilityKills: number;
  abilityUses: number;
  /** 出会ったもの（図鑑の登録用）。'enemy:salesman' のような形。 */
  encountered: string[];
  /** 進んだ割合（0〜1）。 */
  progress: number;
  /** 人物ごとの出来事の回数（'boss.yell'・'coworker.betray' など。遭遇記録・実績用）。 */
  charEvents: Record<string, number>;
}

/** クリアボーナス（仮。SPEC_NOTES.md 参照）。 */
export const CLEAR_BONUS = 1000;

/** 「1:23.45」の形にする。 */
export function formatTime(seconds: number): string {
  const totalCs = Math.max(0, Math.floor(seconds * 100 + 1e-6));
  const m = Math.floor(totalCs / 6000);
  const s = Math.floor((totalCs % 6000) / 100);
  const cs = totalCs % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

/** 自己ベストとの差を「-1.23秒」「+0.50秒」の形にする。 */
export function formatDiff(seconds: number): string {
  const sign = seconds < 0 ? '-' : '+';
  return `${sign}${Math.abs(seconds).toFixed(2)}秒`;
}

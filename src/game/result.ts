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
  upgrades: string[];
  /** ISO 8601 形式の日時。 */
  playedAt: string;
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

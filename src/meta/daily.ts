import { DAILY_CHARACTER_ID } from '../data/characters';
import { GOAL_IDS } from '../data/goals';
import { GENERATOR_VERSION, type StageSeedData } from '../stage/types';

/**
 * デイリーチャレンジ用のステージ（GAME_SPEC 12.2・12.3）。
 * 日本時間の日付から、誰でも同じシード・同じゴールになる（オンラインなしで決まる）。
 * キャラクターは新人社員に固定し、強化は使わない（スキンは見た目だけなので可）。
 * オンラインのランキングは Phase 4 で追加する。
 */
export function dailyKey(now: Date = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 10);
}

/** 週のキー：その週の月曜日の日付（日本時間）。週間ランキングに使う。 */
export function weekKey(now: Date = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const day = jst.getUTCDay(); // 0 = 日曜
  const back = (day + 6) % 7; // 月曜からの日数
  return new Date(jst.getTime() - back * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' の前日。 */
export function previousDay(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  return new Date(d.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 文字列から 32 ビットのハッシュ（FNV-1a）。 */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function dailySeedData(dateKey: string): StageSeedData {
  const seed = hashString(`teiji-tower-daily:${dateKey}`);
  const goalId = GOAL_IDS[hashString(`goal:${dateKey}`) % GOAL_IDS.length];
  return { seed, generatorVersion: GENERATOR_VERSION, goalId, mode: 'daily' };
}

export const DAILY_CHARACTER = DAILY_CHARACTER_ID;

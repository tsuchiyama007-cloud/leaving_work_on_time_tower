import { CHARACTERS } from '../data/characters';
import { GOAL_IDS } from '../data/goals';
import type { GoalId } from '../data/types';
import { weekKey } from '../meta/daily';
import type { RunSubmission } from './types';

/**
 * ランキングの種類（GAME_SPEC 12.2）。ボードは文字列のキーで表す。
 * - fastest:{期間}:{ゴール}[:{キャラ}] … 最速退社（クリアタイムが短い順）。キャラ指定はキャラクター別ランキング
 * - score:{期間}                       … ハイスコア（通常プレイ）
 * - daily:{日付}                       … デイリーチャレンジ（全員同じ条件、クリアタイム順）
 * 期間は all（全期間）か w{週の月曜日}（週間）。
 * 値は小さいほど上位になるよう保存する（スコアは符号を反転）。最速判定に撃破数などは混ぜない。
 */
export type BoardKind = 'fastest' | 'score' | 'daily';

export function fastestBoard(period: 'all' | string, goal: GoalId, characterId?: string): string {
  return `fastest:${period}:${goal}${characterId ? `:${characterId}` : ''}`;
}

export function scoreBoard(period: 'all' | string): string {
  return `score:${period}`;
}

export function dailyBoard(date: string): string {
  return `daily:${date}`;
}

export function weekPeriod(now: Date = new Date()): string {
  return `w${weekKey(now)}`;
}

export function boardKind(board: string): BoardKind | null {
  const k = board.split(':')[0];
  return k === 'fastest' || k === 'score' || k === 'daily' ? k : null;
}

/** ボードキーが正しい形か（サーバーで受け付けるか）。 */
export function isValidBoard(board: string): boolean {
  const p = board.split(':');
  const period = /^(all|w\d{4}-\d{2}-\d{2})$/;
  if (p[0] === 'fastest') {
    return (
      (p.length === 3 || p.length === 4) &&
      period.test(p[1]) &&
      (GOAL_IDS as string[]).includes(p[2]) &&
      (p.length === 3 || p[3] in CHARACTERS)
    );
  }
  if (p[0] === 'score') return p.length === 2 && period.test(p[1]);
  if (p[0] === 'daily') return p.length === 2 && /^\d{4}-\d{2}-\d{2}$/.test(p[1]);
  return false;
}

/** 保存する値（小さいほど上位）。タイムはミリ秒の整数。 */
export function boardValue(kind: BoardKind, sub: Pick<RunSubmission, 'time' | 'score'>): number {
  return kind === 'score' ? -Math.round(sub.score) : Math.round(sub.time * 1000);
}

/** 表示用の値（秒または点）。 */
export function displayValue(kind: BoardKind, stored: number): number {
  return kind === 'score' ? -stored : stored / 1000;
}

/** この記録が載るボードと値。受け付けた（ok の）記録だけに使う。 */
export function boardsForSubmission(sub: RunSubmission, now: Date): { board: string; value: number }[] {
  const out: { board: string; value: number }[] = [];
  if (sub.mode === 'daily') {
    if (sub.cleared && sub.dailyDate) out.push({ board: dailyBoard(sub.dailyDate), value: boardValue('daily', sub) });
    return out;
  }
  const week = weekPeriod(now);
  for (const period of ['all', week]) {
    if (sub.cleared) {
      out.push({ board: fastestBoard(period, sub.goalId), value: boardValue('fastest', sub) });
      out.push({ board: fastestBoard(period, sub.goalId, sub.characterId), value: boardValue('fastest', sub) });
    }
    out.push({ board: scoreBoard(period), value: boardValue('score', sub) });
  }
  return out;
}

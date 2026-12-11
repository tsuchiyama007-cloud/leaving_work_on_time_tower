import type { RunResult } from '../game/result';

/**
 * 自己ベスト（Phase 2 まではアプリを開いている間だけ覚える）。ゴール方式ごとに記録する
 * （ゴールによって所要時間が違うため）。端末への保存は Phase 3 の SaveManager で行う（SPEC_NOTES.md 参照）。
 */
const bestClearTime = new Map<string, number>();
let plays = 0;

export interface RecordUpdate {
  previousBest: number | null;
  isNewBest: boolean;
}

export function recordRun(result: RunResult): RecordUpdate {
  plays++;
  const previousBest = bestClearTime.get(result.goalType) ?? null;
  let isNewBest = false;
  if (result.cleared && (previousBest === null || result.time < previousBest)) {
    bestClearTime.set(result.goalType, result.time);
    isNewBest = true;
  }
  return { previousBest, isNewBest };
}

export function playCount(): number {
  return plays;
}

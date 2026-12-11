import { GOALS, GOAL_IDS } from '../data/goals';
import type { GoalId } from '../data/types';

/**
 * ゴールの抽選（GAME_SPEC 10.5）。同じゴールが続きにくいよう、直近の履歴の重みを下げる。
 * 完全な均等は保証しない。random は 0 以上 1 未満を返す関数（通常は Math.random）。
 */
export function pickGoal(history: readonly GoalId[], random: () => number): GoalId {
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  const weights = GOAL_IDS.map((id) => {
    let w = GOALS[id].weight;
    if (id === last) w *= 0.15;
    else if (id === prev) w *= 0.6;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (let i = 0; i < GOAL_IDS.length; i++) {
    r -= weights[i];
    if (r < 0) return GOAL_IDS[i];
  }
  return GOAL_IDS[GOAL_IDS.length - 1];
}

/** 新しいプレイ用のシード（32 ビットの整数）。 */
export function newSeed(random: () => number): number {
  return Math.floor(random() * 0x100000000) >>> 0;
}

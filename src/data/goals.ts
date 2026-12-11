import type { GoalData, GoalId } from './types';

/** ゴール・脱出方式（GAME_SPEC 10章）。 */
export const GOALS: Record<GoalId, GoalData> = {
  helicopter: {
    id: 'helicopter',
    name: '屋上ヘリ脱出',
    intro: '屋上のヘリで脱出せよ！',
    weight: 1,
    clearBonus: 500,
    targetSize: { w: 110, h: 70 },
  },
  timecard: {
    id: 'timecard',
    name: 'タイムカード脱出',
    intro: 'タイムカードを打刻せよ！',
    weight: 1,
    clearBonus: 500,
    targetSize: { w: 70, h: 70 },
  },
  president: {
    id: 'president',
    name: '社長撃破',
    intro: '社長を倒して会社から解放されよ！',
    weight: 1,
    clearBonus: 1500,
    targetSize: { w: 0, h: 0 },
  },
  window: {
    id: 'window',
    name: '窓から緊急脱出',
    intro: 'パラシュートを拾って窓から脱出せよ！',
    weight: 1,
    clearBonus: 700,
    targetSize: { w: 120, h: 60 },
  },
};

export const GOAL_IDS: GoalId[] = ['helicopter', 'timecard', 'president', 'window'];

/** ヘリポートに留まる必要がある時間（秒）。 */
export const HELI_STAY_TIME = 1.0;
/** タイムカードの打刻アニメーションの時間（秒）。 */
export const STAMP_TIME = 0.8;
/** 窓から飛び出した後の回避イベントの時間（秒）。 */
export const WINDOW_ESCAPE_TIME = 3.0;

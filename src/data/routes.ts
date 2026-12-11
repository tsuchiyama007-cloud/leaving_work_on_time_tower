import type { RouteData, RouteType } from './types';

/** 分岐ルート（GAME_SPEC 9.4）。どのルートにも必ず通れる経路がある（StageValidator で確認）。 */
export const ROUTES: Record<RouteType, RouteData> = {
  safe: { type: 'safe', name: '安全ルート', lengthScale: 1.35, density: 0.7, items: 2, coinBias: 1, maxDifficulty: 2 },
  danger: { type: 'danger', name: '危険ルート', lengthScale: 0.65, density: 1.35, items: 1, coinBias: 1, maxDifficulty: 3 },
  reward: { type: 'reward', name: '報酬ルート', lengthScale: 1.0, density: 1.15, items: 7, coinBias: 2.5, maxDifficulty: 3 },
};

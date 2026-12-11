import type { AbilityData, AbilityId } from './types';

/** 特殊能力（GAME_SPEC 6.2）。追加キャラの能力はここに足し、src/game/ability.ts に効果を書く。 */
export const ABILITIES: Record<AbilityId, AbilityData> = {
  paidLeave: {
    id: 'paidLeave',
    name: '有給休暇',
    duration: 2.0,
    cooldown: 12,
  },
};

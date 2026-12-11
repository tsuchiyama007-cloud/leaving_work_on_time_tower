import type { CharacterData } from './types';

/** 初期版は新人社員のみ（GAME_SPEC 5.2）。追加キャラはここに足す。 */
export const CHARACTERS: Record<string, CharacterData> = {
  newbie: {
    id: 'newbie',
    name: '新人社員',
    maxHp: 3,
    attackMultiplier: 1.0,
    moveSpeed: 520,
    size: { w: 40, h: 54 },
    hitbox: { w: 22, h: 30 },
    weaponId: 'paperThrow',
    abilityId: 'paidLeave',
  },
};

export const DEFAULT_CHARACTER_ID = 'newbie';

import type { CharacterData } from './types';

/**
 * キャラクター（GAME_SPEC 5.1）。数値は初期バランス値で、プレイテストで調整する。
 * 解放はコインで行う。伝説の定時退社マンは、実績「全ゴール制覇」も必要（SPEC_NOTES.md 参照）。
 */
export const CHARACTERS: Record<string, CharacterData> = {
  newbie: {
    id: 'newbie',
    name: '新人社員',
    role: 'バランス型',
    description: '入社1年目。今日こそ定時で帰ると心に誓った。',
    price: 0,
    maxHp: 3,
    attackMultiplier: 1.0,
    moveSpeed: 520,
    size: { w: 40, h: 54 },
    hitbox: { w: 22, h: 30 },
    weaponId: 'paperThrow',
    abilityId: 'paidLeave',
  },
  clerk: {
    id: 'clerk',
    name: '事務員',
    role: 'アイテム収集型',
    description: '整理整頓のプロ。散らばったコインも見逃さない。',
    price: 300,
    maxHp: 3,
    attackMultiplier: 0.9,
    moveSpeed: 520,
    size: { w: 40, h: 54 },
    hitbox: { w: 22, h: 30 },
    weaponId: 'paperThrow',
    abilityId: 'paperSort',
  },
  manager: {
    id: 'manager',
    name: '中間管理職',
    role: '耐久型',
    description: '上と下に挟まれて鍛えられた。根回しで敵の動きを止める。',
    price: 600,
    maxHp: 4,
    attackMultiplier: 1.1,
    moveSpeed: 480,
    size: { w: 44, h: 56 },
    hitbox: { w: 24, h: 32 },
    weaponId: 'paperThrow',
    abilityId: 'nemawashi',
  },
  legend: {
    id: 'legend',
    name: '伝説の定時退社マン',
    role: '高速型',
    description: '入社以来、一度も残業したことがないという噂の男。',
    price: 1000,
    requiresAchievement: 'allGoals',
    maxHp: 2,
    attackMultiplier: 1.0,
    moveSpeed: 600,
    size: { w: 40, h: 54 },
    hitbox: { w: 20, h: 28 },
    weaponId: 'paperThrow',
    abilityId: 'dash',
  },
};

export const CHARACTER_IDS = ['newbie', 'clerk', 'manager', 'legend'] as const;
export const DEFAULT_CHARACTER_ID = 'newbie';
/** デイリーチャレンジ（公平な条件）で使うキャラクター（GAME_SPEC 5.2・12.3）。 */
export const DAILY_CHARACTER_ID = 'newbie';

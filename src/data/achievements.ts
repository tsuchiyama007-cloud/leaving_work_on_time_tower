/**
 * 実績（GAME_SPEC 13.3）。条件の判定は src/meta/progress.ts。
 * reward はコイン、title は解放される称号。
 */
export interface AchievementData {
  id: string;
  name: string;
  description: string;
  reward: number;
  title?: string;
}

export const ACHIEVEMENTS: AchievementData[] = [
  { id: 'firstClear', name: '初めての定時退社', description: '初めてクリアする', reward: 50, title: 'teiji' },
  { id: 'noAttackClear', name: '平和主義者', description: '一度も攻撃せずにクリアする', reward: 200, title: 'pacifist' },
  { id: 'noDamageClear', name: '無傷の帰宅', description: 'ダメージを受けずにクリアする', reward: 150, title: 'flawless' },
  { id: 'oneHpClear', name: 'ギリギリセーフ', description: 'HP 1 でクリアする', reward: 100, title: 'survivor' },
  { id: 'oniHunter', name: '上司キラー', description: '鬼上司を合計 10 人撃退する', reward: 150, title: 'oniHunter' },
  { id: 'paperShredder', name: 'シュレッダー', description: '書類の山・書類の雨を合計 100 個壊す', reward: 150, title: 'shredder' },
  { id: 'noItemClear', name: '手ぶらで帰る', description: 'アイテムを取らずにクリアする', reward: 150, title: 'minimalist' },
  { id: 'abilityMaster', name: '能力者', description: '特殊能力の発動中に敵を合計 20 体倒す', reward: 150, title: 'skilled' },
  { id: 'allGoals', name: '全ゴール制覇', description: '4種類すべてのゴールでクリアする', reward: 300, title: 'escapeArtist' },
  { id: 'presidentDown', name: '下克上', description: '社長を倒す', reward: 100 },
  { id: 'coins1000', name: '交通費の鬼', description: 'コインを合計 1000 枚集める', reward: 100, title: 'accountant' },
  { id: 'plays30', name: '皆勤賞', description: '30 回出社する', reward: 100, title: 'diligent' },
  { id: 'dailyClear', name: '本日の業務完了', description: 'デイリーチャレンジをクリアする', reward: 100 },
];

export function achievementById(id: string): AchievementData | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

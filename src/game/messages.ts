/** 笑える短文（GAME_SPEC 2.2）。増やすときはここに足す。 */
export const GAME_OVER_MESSAGES = [
  'その仕事、明日でよくない？',
  '本日も残業が確定しました。',
  '「ちょっといい？」は、ちょっとじゃない。',
  '退勤ボタンが遠すぎる。',
  '定時は、概念だった。',
];

export const CLEAR_MESSAGES = [
  'お先に失礼します！',
  '定時退社、成功！',
  '明日のことは明日の自分に任せた。',
  '今日の自分を褒めてあげよう。',
];

/** 表示用のゴール名。 */
export const GOAL_NAMES: Record<string, string> = {
  helicopter: '屋上ヘリ脱出',
  timecard: 'タイムカード脱出',
  president: '社長撃破',
  window: '窓から緊急脱出',
};

/** 表示用のルート名。 */
export const ROUTE_NAMES: Record<string, string> = {
  safe: '安全ルート',
  danger: '危険ルート',
  reward: '報酬ルート',
};

export function pickMessage(list: readonly string[], key: number): string {
  return list[Math.abs(Math.floor(key)) % list.length];
}

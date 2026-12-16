import type { EventData, EventId } from './types';

/** 社内イベント（GAME_SPEC 7.3）。必ず予告してから始まる。 */
export const EVENTS: Record<EventId, EventData> = {
  meeting: { id: 'meeting', name: '緊急会議', description: '移動できる範囲が狭くなる！', warnTime: 1.5, duration: 6 },
  phoneCall: { id: 'phoneCall', name: '電話対応', description: '電話が飛んでくる！', warnTime: 1.5, duration: 6 },
  suddenWork: { id: 'suddenWork', name: '突然の仕事', description: '書類の雨が降る！', warnTime: 1.5, duration: 6 },
  bossCall: { id: 'bossCall', name: '上司の呼び出し', description: '鬼上司が追ってくる！', warnTime: 1.5, duration: 7 },
  paidLeaveDenied: { id: 'paidLeaveDenied', name: '有給却下', description: '特殊能力のクールダウンが止まる…', warnTime: 1.0, duration: 8 },
  chime: { id: 'chime', name: '定時チャイム', description: '光る場所を通ればボーナス！', warnTime: 1.0, duration: 6 },
  coworker: { id: 'coworker', name: '同僚が来た', description: '味方か、それとも…？', warnTime: 1.2, duration: 5 },
  clientCall: { id: 'clientCall', name: '取引先からの電話', description: '電話中は動きが遅くなる！', warnTime: 1.2, duration: 5 },
};

/** 緊急会議中にプレイヤーの中心が動ける範囲。 */
export const MEETING_BOUNDS = { min: 100, max: 260 };

/** 取引先からの電話の間、左右移動の速さに掛ける倍率。 */
export const CLIENT_CALL_SPEED = 0.7;

/** 同僚イベントの結果の出やすさ（協力・裏切り・偽装協力）。 */
export const COWORKER_OUTCOMES = { help: 0.45, betray: 0.35, fake: 0.2 } as const;
/** 協力：敵が止まる時間（秒）。 */
export const COWORKER_HELP_STUN = 3;
/** 偽装協力：「こっちです！」から裏切りがばれるまで（秒）。 */
export const COWORKER_FAKE_DELAY = 1.2;
/** 裏切り：残業ゲージの追加量。 */
export const COWORKER_BETRAY_OVERTIME = 15;

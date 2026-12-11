import type { EventData, EventId } from './types';

/** 社内イベント（GAME_SPEC 7.3）。必ず予告してから始まる。 */
export const EVENTS: Record<EventId, EventData> = {
  meeting: { id: 'meeting', name: '緊急会議', description: '移動できる範囲が狭くなる！', warnTime: 1.5, duration: 6 },
  phoneCall: { id: 'phoneCall', name: '電話対応', description: '電話が飛んでくる！', warnTime: 1.5, duration: 6 },
  suddenWork: { id: 'suddenWork', name: '突然の仕事', description: '書類の雨が降る！', warnTime: 1.5, duration: 6 },
  bossCall: { id: 'bossCall', name: '上司の呼び出し', description: '鬼上司が追ってくる！', warnTime: 1.5, duration: 7 },
  paidLeaveDenied: { id: 'paidLeaveDenied', name: '有給却下', description: '特殊能力のクールダウンが止まる…', warnTime: 1.0, duration: 8 },
  chime: { id: 'chime', name: '定時チャイム', description: '光る場所を通ればボーナス！', warnTime: 1.0, duration: 6 },
};

/** 緊急会議中にプレイヤーの中心が動ける範囲。 */
export const MEETING_BOUNDS = { min: 100, max: 260 };

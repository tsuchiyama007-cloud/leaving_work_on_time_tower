import type { StageSectionData, TemplateEntry } from './types';

/**
 * ステージの部品（セクションテンプレート）。StageGenerator がシードに従って選び、つなげる。
 * - 1つずつは必ず通れるように作り、つなげた結果は StageValidator で確認する。
 * - 生成時に左右反転（x → 360 - x、left ↔ right）されることがある。
 * - at はテンプレート内の距離（スクロール速度 110/秒なので 110 ≒ 1秒）。横幅は 360。
 */
const sales = (at: number, x: number): TemplateEntry => ({ at, kind: 'enemy', id: 'salesman', x });
const oni = (at: number, x: number): TemplateEntry => ({ at, kind: 'enemy', id: 'oniBoss', x });
const phone = (at: number, from: 'left' | 'right'): TemplateEntry => ({ at, kind: 'enemy', id: 'phone', from });
const copier = (at: number, x: number): TemplateEntry => ({ at, kind: 'enemy', id: 'copier', x });
const bucho = (at: number, x: number): TemplateEntry => ({ at, kind: 'enemy', id: 'bucho', x });
const lastTrain = (at: number, x: number): TemplateEntry => ({ at, kind: 'enemy', id: 'lastTrainBoss', x });
const small = (at: number, x: number): TemplateEntry => ({ at, kind: 'obstacle', id: 'paperPileSmall', x });
const large = (at: number, x: number): TemplateEntry => ({ at, kind: 'obstacle', id: 'paperPileLarge', x });
const desk = (at: number, from: 'left' | 'right'): TemplateEntry => ({ at, kind: 'obstacle', id: 'flyingDesk', from });
const chair = (at: number, from: 'left' | 'right'): TemplateEntry => ({ at, kind: 'obstacle', id: 'rollingChair', from });
const pool = (at: number, x: number): TemplateEntry => ({ at, kind: 'obstacle', id: 'coffeePool', x });
const laser = (at: number, x: number, w: number): TemplateEntry => ({ at, kind: 'obstacle', id: 'electricLaser', x, w });
const clock = (at: number, x: number): TemplateEntry => ({ at, kind: 'obstacle', id: 'overtimeClock', x });
const rain = (at: number, x: number): TemplateEntry => ({ at, kind: 'obstacle', id: 'paperRain', x });
const item = (at: number, id: string, x: number): TemplateEntry => ({ at, kind: 'item', id, x });

export const SECTIONS: StageSectionData[] = [
  // ---- 導入（難度1） ----
  { id: 'intro-piles', phase: 'intro', difficulty: 1, length: 320, weight: 3, entries: [small(0, 180), small(260, 90), small(260, 270)] },
  { id: 'intro-sales', phase: 'intro', difficulty: 1, length: 260, weight: 3, entries: [sales(0, 120), small(200, 270)] },
  { id: 'intro-pool', phase: 'intro', difficulty: 1, length: 260, weight: 2, entries: [pool(0, 110), small(180, 270)] },
  { id: 'intro-large', phase: 'intro', difficulty: 1, length: 220, weight: 2, entries: [large(0, 90), small(150, 270)] },

  // ---- 中盤（難度1〜2） ----
  { id: 'mid-desk', phase: 'mid', difficulty: 2, length: 360, weight: 3, entries: [desk(0, 'left'), small(260, 270)] },
  { id: 'mid-chair', phase: 'mid', difficulty: 2, length: 300, weight: 3, entries: [chair(0, 'right'), small(200, 100)] },
  { id: 'mid-laser', phase: 'mid', difficulty: 2, length: 220, weight: 2, entries: [laser(0, 120, 240)] },
  { id: 'mid-copier', phase: 'mid', difficulty: 2, length: 320, weight: 2, entries: [copier(0, 180)] },
  { id: 'mid-sales-pair', phase: 'mid', difficulty: 2, length: 280, weight: 3, entries: [sales(0, 90), sales(0, 270), small(170, 180)] },
  { id: 'mid-large-gate', phase: 'mid', difficulty: 1, length: 220, weight: 3, entries: [large(0, 70), large(0, 290)] },
  { id: 'mid-clock', phase: 'mid', difficulty: 2, length: 260, weight: 2, entries: [clock(0, 90), small(130, 260)] },
  { id: 'mid-phones', phase: 'mid', difficulty: 2, length: 420, weight: 2, entries: [phone(0, 'left'), phone(260, 'right')] },
  { id: 'mid-pool-sales', phase: 'mid', difficulty: 1, length: 280, weight: 2, entries: [pool(0, 180), sales(150, 90)] },
  { id: 'mid-bucho', phase: 'mid', difficulty: 2, length: 760, weight: 2, entries: [bucho(0, 180), small(560, 90)] },
  { id: 'mid-last-train', phase: 'mid', difficulty: 2, length: 320, weight: 2, entries: [lastTrain(0, 110), small(200, 280)] },

  // ---- 終盤（難度2〜3） ----
  { id: 'late-laser-pile', phase: 'late', difficulty: 3, length: 260, weight: 2, entries: [laser(0, 240, 240), small(0, 60)] },
  { id: 'late-desks', phase: 'late', difficulty: 3, length: 520, weight: 2, entries: [desk(0, 'left'), desk(460, 'right')] },
  { id: 'late-copiers', phase: 'late', difficulty: 3, length: 340, weight: 2, entries: [copier(0, 80), copier(0, 280)] },
  { id: 'late-mixed', phase: 'late', difficulty: 3, length: 420, weight: 2, entries: [large(0, 180), chair(160, 'left'), small(330, 60), small(330, 300)] },
  { id: 'late-oni', phase: 'late', difficulty: 3, length: 620, weight: 2, entries: [oni(0, 180), small(400, 90)] },
  { id: 'late-pool-desk', phase: 'late', difficulty: 3, length: 380, weight: 2, entries: [pool(0, 180), desk(120, 'right')] },
  { id: 'late-sales-line', phase: 'late', difficulty: 2, length: 320, weight: 2, entries: [sales(0, 70), sales(0, 180), sales(0, 290)] },
  { id: 'late-laser-gate', phase: 'late', difficulty: 2, length: 260, weight: 2, entries: [laser(0, 90, 180), laser(220, 270, 180)] },
  { id: 'late-bucho', phase: 'late', difficulty: 3, length: 760, weight: 2, entries: [bucho(0, 240), small(300, 60), small(600, 300)] },
  { id: 'late-last-train', phase: 'late', difficulty: 3, length: 380, weight: 2, entries: [lastTrain(0, 250), sales(180, 80)] },

  // ---- 社内イベント ----
  {
    id: 'event-meeting',
    phase: 'event',
    difficulty: 2,
    length: 900,
    weight: 1,
    event: 'meeting',
    entries: [small(320, 150), small(560, 220), small(780, 140)],
  },
  {
    id: 'event-phone',
    phase: 'event',
    difficulty: 2,
    length: 860,
    weight: 1,
    event: 'phoneCall',
    entries: [phone(180, 'left'), phone(420, 'right'), phone(660, 'left')],
  },
  {
    id: 'event-sudden-work',
    phase: 'event',
    difficulty: 2,
    length: 900,
    weight: 1,
    event: 'suddenWork',
    entries: [
      rain(170, 60), rain(250, 300), rain(330, 180), rain(410, 90), rain(490, 270),
      rain(570, 150), rain(650, 300), rain(730, 60), rain(810, 220),
    ],
  },
  { id: 'event-boss-call', phase: 'event', difficulty: 2, length: 900, weight: 1, event: 'bossCall', entries: [oni(170, 180)] },
  {
    id: 'event-paid-leave-denied',
    phase: 'event',
    difficulty: 1,
    length: 600,
    weight: 1,
    event: 'paidLeaveDenied',
    entries: [small(200, 180), sales(420, 90)],
  },
  {
    id: 'event-coworker',
    phase: 'event',
    difficulty: 2,
    length: 820,
    weight: 1,
    event: 'coworker',
    entries: [small(280, 90), small(520, 270), small(700, 160)],
  },
  {
    id: 'event-client-call',
    phase: 'event',
    difficulty: 2,
    length: 760,
    weight: 1,
    event: 'clientCall',
    entries: [small(240, 180), sales(440, 90), small(640, 280)],
  },
  { id: 'event-chime', phase: 'event', difficulty: 1, length: 560, weight: 1, event: 'chime', entries: [item(160, 'chimeBonus', 270), small(320, 90)] },

  // ---- 最終区間（ゴール固有。ゴール目標の手前の妨害） ----
  { id: 'final-heli', phase: 'final', difficulty: 2, length: 900, weight: 1, goal: 'helicopter', entries: [oni(0, 180), small(420, 90), small(620, 270)] },
  {
    id: 'final-timecard',
    phase: 'final',
    difficulty: 2,
    length: 760,
    weight: 1,
    goal: 'timecard',
    entries: [sales(0, 120), sales(200, 240), large(420, 180), small(600, 70), small(600, 290)],
  },
  { id: 'final-president', phase: 'final', difficulty: 1, length: 440, weight: 1, goal: 'president', entries: [small(0, 180), item(200, 'coffee', 90)] },
  {
    id: 'final-window',
    phase: 'final',
    difficulty: 2,
    length: 860,
    weight: 1,
    goal: 'window',
    entries: [item(60, 'parachute', 180), chair(300, 'left'), small(520, 90), small(520, 270)],
  },
];

/** 生成に失敗したときに使う、安全な既定パターンで使うテンプレート（難度1・実績のあるもの）。 */
export const FALLBACK_SECTION_IDS = {
  intro: ['intro-piles', 'intro-sales'],
  mid: ['mid-large-gate', 'mid-pool-sales', 'mid-large-gate'],
  late: ['mid-sales-pair', 'mid-large-gate', 'intro-piles'],
};

export function sectionById(id: string): StageSectionData {
  const s = SECTIONS.find((x) => x.id === id);
  if (!s) throw new Error(`section not found: ${id}`);
  return s;
}

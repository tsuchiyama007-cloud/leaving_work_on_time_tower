import { CHARACTERS, DEFAULT_CHARACTER_ID } from '../data/characters';
import { ACHIEVEMENTS } from '../data/achievements';
import { PEOPLE } from '../data/people';
import { COLLECTION } from '../data/collection';
import { GOAL_IDS } from '../data/goals';
import { SKINS, defaultSkinFor, skinById } from '../data/skins';
import { TITLES } from '../data/titles';
import type { GoalId } from '../data/types';
import type { RunResult } from '../game/result';
import { parseSubmission } from '../online/validateRun';
import type { RunSubmission } from '../online/types';

/**
 * セーブデータ（PlayerProgress。GAME_SPEC 17.4）。
 * - version を持ち、古い形式は migrate で今の形に直す（MASTER_PROMPT Phase 3）。
 * - 読み込んだデータは sanitize で1項目ずつ確かめ、おかしな値は既定値に置き換える
 *   （一部が壊れていても、ほかの進行は失わない。ゲームが起動不能にならない）。
 */
export const SAVE_VERSION = 2;

export interface SaveStats {
  plays: number;
  clears: number;
  gameOvers: number;
  kills: number;
  oniDefeated: number;
  papersDestroyed: number;
  abilityKills: number;
  bossDefeated: number;
  /** 合計プレイ時間（秒）。 */
  playTime: number;
}

export interface DailyRecord {
  /** 'YYYY-MM-DD'（日本時間）。 */
  date: string;
  bestTime: number | null;
  plays: number;
  cleared: boolean;
}

/** 設定（GAME_SPEC 4.2・16章）。 */
export interface Settings {
  sound: boolean;
  /** 振動（被弾・クリアなど）。 */
  vibration: boolean;
  /** 左右操作の感度（ドラッグ量に掛ける倍率）。 */
  sensitivity: number;
  /** フレームレートの表示（実機での確認用）。 */
  showFps: boolean;
}

export const SENSITIVITY_RANGE = { min: 0.6, max: 2.0, default: 1.25 };

/** オンライン（ランキング）用の情報。token は匿名プレイヤーの合言葉。 */
export interface OnlineState {
  playerId: string | null;
  token: string | null;
  name: string | null;
  /** 送信待ちの記録（古い順、最大 PENDING_MAX 件）。通信できないときはここに残し、次に送り直す。 */
  pending: RunSubmission[];
}

export const PENDING_MAX = 30;

/** 記録として残すプレイ結果（将来のランキング送信用に、同じ形で保存しておく。GAME_SPEC 14.1）。 */
export type RunRecord = Omit<RunResult, 'stats'>;

export interface SaveData {
  version: number;
  coins: number;
  /** これまでに獲得したコインの合計（使った分も含む）。 */
  totalCoinsEarned: number;
  exp: number;
  stats: SaveStats;
  /** クリアしたことのあるゴール。 */
  goalsCleared: GoalId[];
  characters: { unlocked: string[]; selected: string };
  skins: { owned: string[]; selected: Record<string, string> };
  /** 実績 id → 達成日時。 */
  achievements: Record<string, string>;
  titles: { unlocked: string[]; selected: string };
  /** 図鑑 id → 登録日時。 */
  collection: Record<string, string>;
  /** 人物ごとの遭遇記録（'boss.yell' → 回数）。キーは src/data/people.ts の records。 */
  encounters: Record<string, number>;
  /** ゴールごとの自己ベスト（通常プレイ）。 */
  bestTimes: Partial<Record<GoalId, number>>;
  daily: DailyRecord;
  settings: Settings;
  online: OnlineState;
  /** 直近のプレイ結果（新しい順、最大 RUN_HISTORY_MAX 件）。 */
  runHistory: RunRecord[];
}

export const RUN_HISTORY_MAX = 20;

/** 遭遇記録として保存するキー（人物ごとの出来事）。 */
export const ENCOUNTER_KEYS: string[] = [
  ...Object.values(PEOPLE).flatMap((p) => p.records.map((r) => r.key)),
  'boss.hit',
];

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    coins: 0,
    totalCoinsEarned: 0,
    exp: 0,
    stats: { plays: 0, clears: 0, gameOvers: 0, kills: 0, oniDefeated: 0, papersDestroyed: 0, abilityKills: 0, bossDefeated: 0, playTime: 0 },
    goalsCleared: [],
    characters: { unlocked: [DEFAULT_CHARACTER_ID], selected: DEFAULT_CHARACTER_ID },
    skins: { owned: SKINS.filter((s) => s.price === 0).map((s) => s.id), selected: {} },
    achievements: {},
    titles: { unlocked: ['newcomer'], selected: 'newcomer' },
    collection: {},
    encounters: {},
    bestTimes: {},
    daily: { date: '', bestTime: null, plays: 0, cleared: false },
    settings: { sound: true, vibration: true, sensitivity: SENSITIVITY_RANGE.default, showFps: false },
    online: { playerId: null, token: null, name: null, pending: [] },
    runHistory: [],
  };
}

/** 古いバージョンのデータを今の形に直す。 */
export function migrate(raw: unknown): SaveData {
  const obj = isObject(raw) ? { ...raw } : {};
  const version = typeof obj.version === 'number' ? obj.version : 0;
  // version 1 → 2：オンライン（ランキング）用の項目を追加。ほかの進行はそのまま引き継ぐ
  if (version < 2 && !isObject(obj.online)) {
    obj.online = { playerId: null, token: null, name: null, pending: [] };
  }
  if (version > SAVE_VERSION) {
    // 新しいアプリで保存されたデータ（古いアプリに戻した場合）：分かる項目だけ読む
  }
  return sanitize(obj);
}

/** 1項目ずつ確かめて、正しい形の SaveData を作る。 */
export function sanitize(raw: Record<string, unknown>): SaveData {
  const d = createDefaultSave();
  const out: SaveData = {
    ...d,
    coins: num(raw.coins, 0),
    totalCoinsEarned: num(raw.totalCoinsEarned, 0),
    exp: num(raw.exp, 0),
  };

  const st = isObject(raw.stats) ? raw.stats : {};
  for (const k of Object.keys(d.stats) as (keyof SaveStats)[]) out.stats[k] = num(st[k], 0);

  out.goalsCleared = uniqueKnown(raw.goalsCleared, GOAL_IDS as readonly string[]) as GoalId[];

  const ch = isObject(raw.characters) ? raw.characters : {};
  const unlocked = uniqueKnown(ch.unlocked, Object.keys(CHARACTERS));
  if (!unlocked.includes(DEFAULT_CHARACTER_ID)) unlocked.unshift(DEFAULT_CHARACTER_ID);
  out.characters = {
    unlocked,
    selected: typeof ch.selected === 'string' && unlocked.includes(ch.selected) ? ch.selected : DEFAULT_CHARACTER_ID,
  };

  const sk = isObject(raw.skins) ? raw.skins : {};
  const owned = uniqueKnown(sk.owned, SKINS.map((s) => s.id));
  for (const s of SKINS) if (s.price === 0 && !owned.includes(s.id)) owned.push(s.id);
  const selected: Record<string, string> = {};
  const selRaw = isObject(sk.selected) ? sk.selected : {};
  for (const [charId, skinId] of Object.entries(selRaw)) {
    const skin = typeof skinId === 'string' ? skinById(skinId) : undefined;
    if (skin && skin.characterId === charId && owned.includes(skin.id)) selected[charId] = skin.id;
  }
  out.skins = { owned, selected };

  out.achievements = dateMap(raw.achievements, ACHIEVEMENTS.map((a) => a.id));

  const tt = isObject(raw.titles) ? raw.titles : {};
  const titles = uniqueKnown(tt.unlocked, TITLES.map((t) => t.id));
  if (!titles.includes('newcomer')) titles.unshift('newcomer');
  out.titles = { unlocked: titles, selected: typeof tt.selected === 'string' && titles.includes(tt.selected) ? tt.selected : 'newcomer' };

  out.collection = dateMap(raw.collection, COLLECTION.map((c) => c.id));

  const en = isObject(raw.encounters) ? raw.encounters : {};
  out.encounters = {};
  for (const k of ENCOUNTER_KEYS) {
    const v = num(en[k], 0);
    if (v > 0) out.encounters[k] = Math.floor(v);
  }

  const bt = isObject(raw.bestTimes) ? raw.bestTimes : {};
  for (const g of GOAL_IDS) {
    const v = bt[g];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.bestTimes[g] = v;
  }

  const dl = isObject(raw.daily) ? raw.daily : {};
  out.daily = {
    date: typeof dl.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dl.date) ? dl.date : '',
    bestTime: typeof dl.bestTime === 'number' && Number.isFinite(dl.bestTime) && dl.bestTime > 0 ? dl.bestTime : null,
    plays: num(dl.plays, 0),
    cleared: dl.cleared === true,
  };

  const se = isObject(raw.settings) ? raw.settings : {};
  const sens = typeof se.sensitivity === 'number' && Number.isFinite(se.sensitivity) ? se.sensitivity : SENSITIVITY_RANGE.default;
  out.settings = {
    sound: typeof se.sound === 'boolean' ? se.sound : true,
    vibration: typeof se.vibration === 'boolean' ? se.vibration : true,
    sensitivity: Math.min(SENSITIVITY_RANGE.max, Math.max(SENSITIVITY_RANGE.min, Math.round(sens * 100) / 100)),
    showFps: se.showFps === true,
  };

  const on = isObject(raw.online) ? raw.online : {};
  const okId = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_.-]{8,200}$/.test(v) ? v : null);
  const playerId = okId(on.playerId);
  const token = okId(on.token);
  out.online = {
    // ID と合言葉はそろっていないと使えない
    playerId: playerId && token ? playerId : null,
    token: playerId && token ? token : null,
    name: playerId && token && typeof on.name === 'string' ? on.name.slice(0, 40) : null,
    pending: Array.isArray(on.pending)
      ? on.pending.map((p) => parseSubmission(p)).filter((p): p is RunSubmission => p !== null).slice(-PENDING_MAX)
      : [],
  };

  out.runHistory = Array.isArray(raw.runHistory)
    ? (raw.runHistory.filter((r) => isObject(r) && typeof r.time === 'number' && typeof r.cleared === 'boolean') as RunRecord[]).slice(0, RUN_HISTORY_MAX)
    : [];
  out.version = SAVE_VERSION;
  return out;
}

/** 選んでいるスキン（未設定なら既定のスキン）。 */
export function selectedSkinId(save: SaveData, characterId: string): string {
  return save.skins.selected[characterId] ?? defaultSkinFor(characterId).id;
}

// ---------------------------------------------------------------- 小物

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;
}

function uniqueKnown(v: unknown, known: readonly string[]): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) if (typeof x === 'string' && known.includes(x) && !out.includes(x)) out.push(x);
  return out;
}

function dateMap(v: unknown, known: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObject(v)) return out;
  for (const [k, val] of Object.entries(v)) if (known.includes(k) && typeof val === 'string') out[k] = val;
  return out;
}

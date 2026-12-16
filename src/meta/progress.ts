import { ACHIEVEMENTS } from '../data/achievements';
import { CHARACTERS } from '../data/characters';
import { COLLECTION } from '../data/collection';
import { GOAL_IDS } from '../data/goals';
import { skinById } from '../data/skins';
import { LEVEL_TITLES } from '../data/titles';
import type { GoalId } from '../data/types';
import type { RunResult } from '../game/result';
import { ENCOUNTER_KEYS, RUN_HISTORY_MAX, type SaveData } from '../save/saveData';

/**
 * やり込み要素の計算（画面・保存から切り離した純粋な関数）。
 * プレイ結果をセーブデータに反映し、もらえた報酬をまとめて返す。
 * ゲームオーバーでも、取得済みのコイン・経験値・図鑑登録・実績の進行は残す。
 * クリアしていないので、クリア報酬は付かない（GAME_SPEC 13.4）。
 */

/** クリア報酬（コイン）。 */
export const CLEAR_COINS = 30;
export const DAILY_CLEAR_COINS = 50;
/** 敵1体あたりのコイン。 */
export const COINS_PER_KILL = 1;
/** レベルが上がったときのコイン。 */
export const LEVEL_UP_COINS = 50;

export interface RunReward {
  coinsPicked: number;
  coinsFromKills: number;
  coinsFromClear: number;
  coinsFromAchievements: number;
  coinsFromLevelUp: number;
  totalCoins: number;
  exp: number;
  levelBefore: number;
  levelAfter: number;
  newAchievements: string[];
  newTitles: string[];
  newCollection: string[];
  /** この結果で自己ベストを更新したか（クリア時）。 */
  isNewBest: boolean;
  /** 更新前の自己ベスト（通常プレイはゴール別、デイリーは今日の記録）。 */
  previousBest: number | null;
}

/** 経験値から社員レベル。レベル L になるには 50 × L × (L − 1) が必要（2: 100, 3: 300, 5: 1000, 10: 4500）。 */
export function levelForExp(exp: number): number {
  let level = 1;
  while (expForLevel(level + 1) <= exp) level++;
  return level;
}

export function expForLevel(level: number): number {
  return 50 * level * (level - 1);
}

/** 1プレイで得る経験値。進んだ距離・撃破数・クリアで決まる。 */
export function expForRun(r: RunResult): number {
  return Math.round(r.stats.progress * 60) + r.kills * 2 + (r.cleared ? 60 : 0);
}

const PAPER_IDS = ['paperPileSmall', 'paperRain'];

export function applyRunResult(save: SaveData, r: RunResult, now: string = new Date().toISOString()): { save: SaveData; reward: RunReward } {
  const s: SaveData = structuredCloneSave(save);
  const levelBefore = levelForExp(s.exp);

  // 累計の記録
  s.stats.plays++;
  if (r.cleared) s.stats.clears++;
  else s.stats.gameOvers++;
  s.stats.kills += r.kills;
  s.stats.oniDefeated += r.stats.defeated.oniBoss ?? 0;
  s.stats.papersDestroyed += PAPER_IDS.reduce((a, id) => a + (r.stats.destroyed[id] ?? 0), 0);
  s.stats.abilityKills += r.stats.abilityKills;
  s.stats.bossDefeated += r.stats.defeated.president ?? 0;
  s.stats.playTime += r.time;
  // 人物ごとの遭遇記録
  for (const [k, v] of Object.entries(r.stats.charEvents ?? {})) {
    if (ENCOUNTER_KEYS.includes(k) && Number.isFinite(v) && v > 0) s.encounters[k] = (s.encounters[k] ?? 0) + v;
  }
  if (r.cleared && GOAL_IDS.includes(r.goalType as GoalId) && !s.goalsCleared.includes(r.goalType as GoalId)) {
    s.goalsCleared.push(r.goalType as GoalId);
  }

  // 図鑑
  const known = new Set(COLLECTION.map((c) => c.id));
  const newCollection: string[] = [];
  const seenRare = (r.reactionsSeen ?? []).map((id) => `rare:${id}`);
  for (const id of [...r.stats.encountered, ...seenRare]) {
    if (known.has(id) && !s.collection[id]) {
      s.collection[id] = now;
      newCollection.push(id);
    }
  }

  // コイン（プレイ報酬・撃破・クリア）
  const coinsPicked = r.coins;
  const coinsFromKills = r.kills * COINS_PER_KILL;
  const coinsFromClear = r.cleared ? (r.mode === 'daily' ? DAILY_CLEAR_COINS : CLEAR_COINS) : 0;
  let coins = coinsPicked + coinsFromKills + coinsFromClear;
  s.coins += coins;
  s.totalCoinsEarned += coins;

  // 自己ベスト
  let previousBest: number | null = null;
  let isNewBest = false;
  if (r.mode === 'daily') {
    previousBest = s.daily.bestTime;
    s.daily.plays++;
    if (r.cleared) {
      s.daily.cleared = true;
      if (previousBest === null || r.time < previousBest) {
        s.daily.bestTime = r.time;
        isNewBest = true;
      }
    }
  } else if (GOAL_IDS.includes(r.goalType as GoalId)) {
    const g = r.goalType as GoalId;
    previousBest = s.bestTimes[g] ?? null;
    if (r.cleared && (previousBest === null || r.time < previousBest)) {
      s.bestTimes[g] = r.time;
      isNewBest = true;
    }
  }

  // 実績（達成したら、コインと称号）
  const newAchievements: string[] = [];
  const newTitles: string[] = [];
  let coinsFromAchievements = 0;
  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id] || !achievementMet(a.id, s, r)) continue;
    s.achievements[a.id] = now;
    newAchievements.push(a.id);
    coinsFromAchievements += a.reward;
    if (a.title && !s.titles.unlocked.includes(a.title)) {
      s.titles.unlocked.push(a.title);
      newTitles.push(a.title);
    }
  }
  s.coins += coinsFromAchievements;
  s.totalCoinsEarned += coinsFromAchievements;
  coins += coinsFromAchievements;
  // 「コインを合計 1000 枚」は実績報酬を足した後にもう一度見る
  if (!s.achievements.coins1000 && achievementMet('coins1000', s, r)) {
    const a = ACHIEVEMENTS.find((x) => x.id === 'coins1000')!;
    s.achievements.coins1000 = now;
    newAchievements.push('coins1000');
    s.coins += a.reward;
    s.totalCoinsEarned += a.reward;
    coinsFromAchievements += a.reward;
    coins += a.reward;
    if (a.title && !s.titles.unlocked.includes(a.title)) {
      s.titles.unlocked.push(a.title);
      newTitles.push(a.title);
    }
  }

  // 経験値・社員レベル
  const exp = expForRun(r);
  s.exp += exp;
  const levelAfter = levelForExp(s.exp);
  const coinsFromLevelUp = (levelAfter - levelBefore) * LEVEL_UP_COINS;
  s.coins += coinsFromLevelUp;
  s.totalCoinsEarned += coinsFromLevelUp;
  coins += coinsFromLevelUp;
  for (const lt of LEVEL_TITLES) {
    if (levelAfter >= lt.level && !s.titles.unlocked.includes(lt.title)) {
      s.titles.unlocked.push(lt.title);
      newTitles.push(lt.title);
    }
  }

  // プレイ結果の記録（新しい順）
  const { stats: _stats, ...record } = r;
  s.runHistory = [record, ...s.runHistory].slice(0, RUN_HISTORY_MAX);

  return {
    save: s,
    reward: {
      coinsPicked,
      coinsFromKills,
      coinsFromClear,
      coinsFromAchievements,
      coinsFromLevelUp,
      totalCoins: coins,
      exp,
      levelBefore,
      levelAfter,
      newAchievements,
      newTitles,
      newCollection,
      isNewBest,
      previousBest,
    },
  };
}

function achievementMet(id: string, s: SaveData, r: RunResult): boolean {
  switch (id) {
    case 'firstClear':
      return r.cleared;
    case 'noAttackClear':
      return r.cleared && r.stats.shotsFired === 0;
    case 'noDamageClear':
      return r.cleared && r.damageTaken === 0;
    case 'oneHpClear':
      return r.cleared && r.stats.hpLeft === 1;
    case 'oniHunter':
      return s.stats.oniDefeated >= 10;
    case 'paperShredder':
      return s.stats.papersDestroyed >= 100;
    case 'noItemClear':
      return r.cleared && r.itemsCollected === 0;
    case 'abilityMaster':
      return s.stats.abilityKills >= 20;
    case 'allGoals':
      return GOAL_IDS.every((g) => s.goalsCleared.includes(g));
    case 'presidentDown':
      return (r.stats.defeated.president ?? 0) > 0;
    case 'coins1000':
      return s.totalCoinsEarned >= 1000;
    case 'plays30':
      return s.stats.plays >= 30;
    case 'dailyClear':
      return r.mode === 'daily' && r.cleared;
    case 'bossYelled10':
      return (s.encounters['boss.yell'] ?? 0) >= 10;
    case 'managerDodge':
      return (s.encounters['manager.dodge'] ?? 0) >= 1;
    case 'coworkerBetrayed':
      return (s.encounters['coworker.betray'] ?? 0) >= 1;
    case 'clientCalls10':
      return (s.encounters['client.call'] ?? 0) >= 10;
    case 'lastTrainDown':
      return (s.encounters['exhaustedBoss.defeat'] ?? 0) >= 1;
    default:
      return false;
  }
}

/** 実績の進み具合（表示用。累計で達成するものだけ）。 */
export function achievementProgress(id: string, s: SaveData): { value: number; target: number } | null {
  switch (id) {
    case 'oniHunter':
      return { value: Math.min(10, s.stats.oniDefeated), target: 10 };
    case 'paperShredder':
      return { value: Math.min(100, s.stats.papersDestroyed), target: 100 };
    case 'abilityMaster':
      return { value: Math.min(20, s.stats.abilityKills), target: 20 };
    case 'allGoals':
      return { value: s.goalsCleared.length, target: 4 };
    case 'coins1000':
      return { value: Math.min(1000, s.totalCoinsEarned), target: 1000 };
    case 'plays30':
      return { value: Math.min(30, s.stats.plays), target: 30 };
    case 'bossYelled10':
      return { value: Math.min(10, s.encounters['boss.yell'] ?? 0), target: 10 };
    case 'clientCalls10':
      return { value: Math.min(10, s.encounters['client.call'] ?? 0), target: 10 };
    default:
      return null;
  }
}

// ---------------------------------------------------------------- 解放・選択

export type ShopResult = { ok: true; save: SaveData } | { ok: false; reason: string };

/** キャラクターの解放条件を満たしているか（コインは別）。 */
export function characterRequirementMet(save: SaveData, characterId: string): boolean {
  const c = CHARACTERS[characterId];
  if (!c) return false;
  return !c.requiresAchievement || !!save.achievements[c.requiresAchievement];
}

export function unlockCharacter(save: SaveData, characterId: string): ShopResult {
  const c = CHARACTERS[characterId];
  if (!c) return { ok: false, reason: 'キャラクターが見つかりません' };
  if (save.characters.unlocked.includes(characterId)) return { ok: false, reason: 'すでに解放済みです' };
  if (!characterRequirementMet(save, characterId)) return { ok: false, reason: '解放の条件を満たしていません' };
  if (save.coins < c.price) return { ok: false, reason: 'コインが足りません' };
  const s = structuredCloneSave(save);
  s.coins -= c.price;
  s.characters.unlocked.push(characterId);
  s.characters.selected = characterId;
  return { ok: true, save: s };
}

export function selectCharacter(save: SaveData, characterId: string): ShopResult {
  if (!save.characters.unlocked.includes(characterId)) return { ok: false, reason: 'まだ解放されていません' };
  const s = structuredCloneSave(save);
  s.characters.selected = characterId;
  return { ok: true, save: s };
}

export function buySkin(save: SaveData, skinId: string): ShopResult {
  const skin = skinById(skinId);
  if (!skin) return { ok: false, reason: 'スキンが見つかりません' };
  if (save.skins.owned.includes(skinId)) return { ok: false, reason: 'すでに持っています' };
  if (!save.characters.unlocked.includes(skin.characterId)) return { ok: false, reason: '先にキャラクターを解放してください' };
  if (save.coins < skin.price) return { ok: false, reason: 'コインが足りません' };
  const s = structuredCloneSave(save);
  s.coins -= skin.price;
  s.skins.owned.push(skinId);
  s.skins.selected[skin.characterId] = skinId;
  return { ok: true, save: s };
}

export function selectSkin(save: SaveData, skinId: string): ShopResult {
  const skin = skinById(skinId);
  if (!skin || !save.skins.owned.includes(skinId)) return { ok: false, reason: 'まだ持っていません' };
  const s = structuredCloneSave(save);
  s.skins.selected[skin.characterId] = skinId;
  return { ok: true, save: s };
}

export function selectTitle(save: SaveData, titleId: string): ShopResult {
  if (!save.titles.unlocked.includes(titleId)) return { ok: false, reason: 'まだ解放されていません' };
  const s = structuredCloneSave(save);
  s.titles.selected = titleId;
  return { ok: true, save: s };
}

export function setSound(save: SaveData, on: boolean): SaveData {
  return updateSettings(save, { sound: on });
}

export function updateSettings(save: SaveData, patch: Partial<SaveData['settings']>): SaveData {
  const s = structuredCloneSave(save);
  s.settings = { ...s.settings, ...patch };
  return s;
}

/** 日付が変わっていたら、デイリーの記録を今日の分に切り替える。 */
export function rollDaily(save: SaveData, today: string): SaveData {
  if (save.daily.date === today) return save;
  const s = structuredCloneSave(save);
  s.daily = { date: today, bestTime: null, plays: 0, cleared: false };
  return s;
}

function structuredCloneSave(s: SaveData): SaveData {
  return JSON.parse(JSON.stringify(s)) as SaveData;
}

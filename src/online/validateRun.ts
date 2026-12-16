import { PRESIDENT } from '../data/boss';
import { CHARACTERS, DAILY_CHARACTER_ID } from '../data/characters';
import { ENEMIES } from '../data/enemies';
import { GOAL_IDS, GOALS, HELI_STAY_TIME, STAMP_TIME, WINDOW_ESCAPE_TIME } from '../data/goals';
import { COFFEE_TO_COINS, ITEMS, POWER_MULTIPLIER } from '../data/items';
import { OBSTACLES } from '../data/obstacles';
import type { GoalId } from '../data/types';
import { WEAPONS } from '../data/weapons';
import { PLAYER_OFFSET_FROM_BOTTOM, SCROLL_SPEED, WORLD_HEIGHT_MIN } from '../game/config';
import { CLEAR_BONUS } from '../game/result';
import { dailyKey, dailySeedData, previousDay } from '../meta/daily';
import { buildPlanForAttempt, fallbackPlan, MAX_ATTEMPTS } from '../stage/generator';
import { GENERATOR_VERSION, planPaths, type PlanSegment, type StagePlan, type StageSeedData } from '../stage/types';
import { validatePlan } from '../stage/validator';
import type { RunSubmission, Verdict } from './types';

/**
 * 送られてきた記録の整合性検証（記録検証。GAME_SPEC 14.3）。サーバーで使う。
 * - クライアントの申告値は信用しない。seed から同じステージを作り直し、そのステージで「ありえる範囲」かを確かめる。
 * - 形がおかしい・対応していない生成バージョン・デイリーの条件違反は rejected（受け付けない）。
 * - 範囲外（速すぎる・スコアが多すぎるなど）は held（保存はするがランキングに載せない。あとで確認・除外できる）。
 * - 完全な不正防止は保証しない（操作を記録して再生する検証まではしていない）。
 */
export interface ValidationResult {
  verdict: Verdict;
  reasons: string[];
}

/** 送信できる最大のプレイ時間（秒）。 */
export const MAX_RUN_TIME = 900;
/** タイムの許容誤差（割合）。 */
const TIME_TOLERANCE = 0.03;

export function validateSubmission(raw: unknown, now: Date): ValidationResult & { submission?: RunSubmission } {
  const sub = parseSubmission(raw);
  if (!sub) return { verdict: 'rejected', reasons: ['malformed'] };
  if (sub.generatorVersion !== GENERATOR_VERSION) return { verdict: 'rejected', reasons: ['unsupported_version'], submission: sub };

  // デイリー：その日のシード・ゴール・新人社員でなければ受け付けない（今日と昨日の分まで）
  if (sub.mode === 'daily') {
    const today = dailyKey(now);
    const d = sub.dailyDate;
    if (!d || (d !== today && d !== previousDay(today))) return { verdict: 'rejected', reasons: ['daily_expired'], submission: sub };
    const expected = dailySeedData(d);
    if (expected.seed !== sub.seed || expected.goalId !== sub.goalId || sub.characterId !== DAILY_CHARACTER_ID) {
      return { verdict: 'rejected', reasons: ['daily_mismatch'], submission: sub };
    }
  }

  const seedData: StageSeedData = { seed: sub.seed, generatorVersion: sub.generatorVersion, goalId: sub.goalId, mode: sub.mode };
  const plan = sub.usedFallback ? fallbackPlan(seedData, MAX_ATTEMPTS) : buildPlanForAttempt(seedData, sub.generatorAttempts);
  const reasons: string[] = [];
  if (!sub.usedFallback && validatePlan(plan).length > 0) reasons.push('plan_invalid');

  // 通ったルートの1本道（ルート不明のときは両方を見て、甘いほうの上限を使う）
  const paths = planPaths(plan);
  const routeIdx = plan.branch.findIndex((b) => b.route === sub.route);
  if (sub.cleared && routeIdx < 0) reasons.push('route_invalid');
  const candidates = routeIdx >= 0 ? [paths[routeIdx]] : paths;
  const bounds = candidates.map((p) => runBounds(p, plan, sub)).reduce(looser);

  if (sub.time <= 0 || sub.time > MAX_RUN_TIME) reasons.push('time_range');
  if (sub.cleared && sub.time < bounds.minClearTime * (1 - TIME_TOLERANCE)) reasons.push('too_fast');
  if (sub.kills > bounds.maxKills) reasons.push('kills_over');
  if (sub.coins > bounds.maxCoins) reasons.push('coins_over');
  if (sub.itemsCollected > bounds.maxItems) reasons.push('items_over');
  if (sub.score > bounds.maxScore) reasons.push('score_over');
  if (sub.damageTaken > bounds.maxDamage) reasons.push('damage_over');
  if (!sub.cleared && sub.damageTaken < CHARACTERS[sub.characterId].maxHp && sub.time < MAX_RUN_TIME) {
    // ゲームオーバーなのに HP が尽きていない（途中でやめた記録は送らない約束）
    reasons.push('gameover_without_damage');
  }
  return { verdict: reasons.length ? 'held' : 'ok', reasons, submission: sub };
}

export interface RunBounds {
  minClearTime: number;
  maxKills: number;
  maxCoins: number;
  maxItems: number;
  maxScore: number;
  maxDamage: number;
}

/** ステージの1本道から、ありえる値の範囲を計算する。 */
export function runBounds(path: PlanSegment[], plan: StagePlan, sub: Pick<RunSubmission, 'time' | 'goalId' | 'characterId'>): RunBounds {
  const goal = plan.seedData.goalId as GoalId;
  const character = CHARACTERS[sub.characterId];
  const distance = path.reduce((a, s) => a + s.length, 0);
  const playerYMin = WORLD_HEIGHT_MIN - PLAYER_OFFSET_FROM_BOTTOM;

  // いちばん速いクリアタイム（スクロールは一定速度より速くならない）
  let minClearTime: number;
  if (goal === 'president') {
    const weapon = WEAPONS[character.weaponId];
    const maxDps = (weapon.damage * character.attackMultiplier * POWER_MULTIPLIER) / weapon.interval;
    const entry = (PRESIDENT.y + PRESIDENT.size.h) / 90;
    minClearTime = distance / SCROLL_SPEED + entry + PRESIDENT.hp / maxDps;
  } else {
    const action = goal === 'helicopter' ? HELI_STAY_TIME : goal === 'timecard' ? STAMP_TIME : WINDOW_ESCAPE_TIME;
    minClearTime = (distance + playerYMin + GOALS[goal].targetSize.h) / SCROLL_SPEED + action;
  }

  let enemies = 0;
  let enemyScore = 0;
  let obstacleScore = 0;
  let coinItems = 0;
  let coffees = 0;
  let chimes = 0;
  let items = 0;
  for (const seg of path) {
    for (const e of seg.entries) {
      if (e.kind === 'event' && e.id === 'coworker') {
        // 同僚の裏切りで鬼上司が1人来ることがある
        enemies++;
        enemyScore += ENEMIES.oniBoss.score;
      } else if (e.kind === 'enemy') {
        enemies++;
        enemyScore += ENEMIES[e.id].score;
      } else if (e.kind === 'obstacle') {
        const o = OBSTACLES[e.id];
        if (o.destructible) obstacleScore += o.score;
      } else if (e.kind === 'item') {
        items++;
        const it = ITEMS[e.id];
        if (it.effect === 'coin') coinItems += it.value;
        if (it.effect === 'heal') coffees++;
        if (it.effect === 'chimeBonus') chimes++;
      }
    }
  }
  const t = Math.min(MAX_RUN_TIME, Math.max(0, sub.time));
  // 強制残業中の追加出現（2.4 秒に1体）と、窓ゴールで落ちてくるパラシュート
  const extra = Math.ceil(t / 2.4) + 1;
  const maxKills = enemies + extra + (goal === 'president' ? 1 : 0);
  const maxCoins = coinItems + coffees * COFFEE_TO_COINS + chimes * ITEMS.chimeBonus.value;
  const maxItems = items + (goal === 'window' ? Math.ceil(t / 2) + 1 : 0);
  const maxScore =
    enemyScore +
    obstacleScore +
    extra * Math.max(ENEMIES.salesman.score, OBSTACLES.paperPileSmall.score) +
    maxCoins * 10 +
    chimes * 300 +
    (goal === 'president' ? PRESIDENT.score : 0) +
    CLEAR_BONUS +
    GOALS[goal].clearBonus;
  const maxDamage = character.maxHp + coffees;
  return { minClearTime, maxKills, maxCoins, maxItems, maxScore, maxDamage };
}

function looser(a: RunBounds, b: RunBounds): RunBounds {
  return {
    minClearTime: Math.min(a.minClearTime, b.minClearTime),
    maxKills: Math.max(a.maxKills, b.maxKills),
    maxCoins: Math.max(a.maxCoins, b.maxCoins),
    maxItems: Math.max(a.maxItems, b.maxItems),
    maxScore: Math.max(a.maxScore, b.maxScore),
    maxDamage: Math.max(a.maxDamage, b.maxDamage),
  };
}

/** 形を確かめて取り出す。おかしければ null。 */
export function parseSubmission(raw: unknown): RunSubmission | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max = 64) => typeof v === 'string' && v.length > 0 && v.length <= max;
  const int = (v: unknown, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
  const numv = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
  if (!str(r.clientRunId) || !/^[A-Za-z0-9_-]+$/.test(r.clientRunId as string)) return null;
  if (!str(r.appVersion, 32) || !str(r.generatorVersion, 32)) return null;
  if (!int(r.generatorAttempts, MAX_ATTEMPTS) || (r.generatorAttempts as number) < 1) return null;
  if (typeof r.usedFallback !== 'boolean' || typeof r.cleared !== 'boolean') return null;
  if (!int(r.seed, 0xffffffff)) return null;
  if (!(GOAL_IDS as unknown[]).includes(r.goalId)) return null;
  if (r.mode !== 'normal' && r.mode !== 'daily') return null;
  if (r.dailyDate !== null && !(typeof r.dailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.dailyDate))) return null;
  if (typeof r.characterId !== 'string' || !(r.characterId in CHARACTERS)) return null;
  if (!numv(r.time, 100000)) return null;
  for (const k of ['score', 'kills', 'coins', 'itemsCollected', 'damageTaken']) if (!int(r[k], 10_000_000)) return null;
  if (r.route !== null && r.route !== 'safe' && r.route !== 'danger' && r.route !== 'reward') return null;
  if (!str(r.playedAt, 40)) return null;
  return {
    clientRunId: r.clientRunId as string,
    appVersion: r.appVersion as string,
    generatorVersion: r.generatorVersion as string,
    generatorAttempts: r.generatorAttempts as number,
    usedFallback: r.usedFallback as boolean,
    seed: r.seed as number,
    goalId: r.goalId as GoalId,
    mode: r.mode as 'normal' | 'daily',
    dailyDate: (r.dailyDate as string | null) ?? null,
    characterId: r.characterId as string,
    cleared: r.cleared as boolean,
    time: r.time as number,
    score: r.score as number,
    kills: r.kills as number,
    coins: r.coins as number,
    itemsCollected: r.itemsCollected as number,
    damageTaken: r.damageTaken as number,
    route: r.route as RunSubmission['route'],
    playedAt: r.playedAt as string,
  };
}

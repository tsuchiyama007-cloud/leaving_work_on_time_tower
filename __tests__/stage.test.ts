import { GOAL_IDS } from '../src/data/goals';
import { ROUTES } from '../src/data/routes';
import type { GoalId } from '../src/data/types';
import { GameWorld } from '../src/game/world';
import { fallbackPlan, generateStage, generateStageDetailed, MAX_ATTEMPTS } from '../src/stage/generator';
import { GENERATOR_VERSION, planPaths, type StagePlan, type StageSeedData } from '../src/stage/types';
import { DURATION_RANGE, validatePlan } from '../src/stage/validator';
import { playWithBot } from './bot';
import { makePlan, moveTo, runUntil, startPlaying } from './helpers';

const sd = (seed: number, goalId: GoalId = 'timecard'): StageSeedData => ({
  seed,
  generatorVersion: GENERATOR_VERSION,
  goalId,
  mode: 'normal',
});

const signature = (p: StagePlan) =>
  [...p.before, ...p.branch, ...p.after, p.final].map((s) => `${s.route ?? s.name}:${s.sections.join(',')}`).join('|');

describe('シード管理・再現性', () => {
  test('同じシード・同じ生成バージョンなら、まったく同じステージになる', () => {
    for (const seed of [1, 42, 123456, 4294967295]) {
      for (const g of GOAL_IDS) {
        expect(generateStage(sd(seed, g))).toEqual(generateStage(sd(seed, g)));
      }
    }
  });

  test('同じシード・同じ操作なら、プレイ結果（タイム・スコア・撃破数）も同じになる', () => {
    const play = () => {
      const w = new GameWorld({ viewWidth: 390, viewHeight: 844, seedData: sd(777, 'president') });
      playWithBot(w);
      const r = w.result!;
      return { cleared: r.cleared, time: r.time, score: r.score, kills: r.kills, coins: r.coins, route: r.route };
    };
    expect(play()).toEqual(play());
  });

  test('異なるシードでは、いろいろなステージができる', () => {
    const set = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) set.add(signature(generateStage(sd(seed * 31337))));
    expect(set.size).toBeGreaterThanOrEqual(28);
  });

  test('分岐の左右には違う種類のルートが入る', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const p = generateStage(sd(seed));
      expect(p.branch[0].route).not.toBe(p.branch[1].route);
    }
  });
});

describe('生成結果の妥当性検証', () => {
  test('多数のシード・全ゴールで、検証に通ったステージ（または安全な既定パターン）になる', () => {
    let fallback = 0;
    for (let seed = 1; seed <= 150; seed++) {
      for (const g of GOAL_IDS) {
        const p = generateStage(sd(seed * 2654435761, g));
        expect(validatePlan(p)).toEqual([]);
        if (p.usedFallback) fallback++;
      }
    }
    // 既定パターンに頼りすぎていない
    expect(fallback).toBeLessThan(10);
  });

  test('所要時間が目標の範囲に収まる（どちらのルートでも）', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const path of planPaths(generateStage(sd(seed, 'president')))) {
        const t = path.reduce((a, s) => a + s.length, 0) / 110;
        expect(t).toBeGreaterThan(DURATION_RANGE.min - 20);
        expect(t).toBeLessThan(DURATION_RANGE.max);
      }
    }
  });

  test('ルートの性格：安全ルートは長く、危険ルートは短く、報酬ルートはアイテムが多い', () => {
    expect(ROUTES.safe.lengthScale).toBeGreaterThan(ROUTES.danger.lengthScale);
    for (let seed = 1; seed <= 30; seed++) {
      const p = generateStage(sd(seed));
      for (const r of p.branch) {
        const items = r.entries.filter((e) => e.kind === 'item').length;
        if (r.route === 'reward') expect(items).toBeGreaterThanOrEqual(5);
        if (r.route === 'safe') expect(r.length).toBeGreaterThan(2300);
        if (r.route === 'danger') expect(r.length).toBeLessThan(2300);
      }
    }
  });

  test('社内イベントは1〜2回で、導入区間には入らない', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const p = generateStage(sd(seed));
      const events = planPaths(p)[0].flatMap((s) => s.entries.filter((e) => e.kind === 'event').map(() => s.name));
      expect(events.length).toBeGreaterThanOrEqual(1);
      expect(events.length).toBeLessThanOrEqual(2);
      expect(events).not.toContain('intro');
    }
  });

  test('回避不能な配置（全幅をふさぐ）を検出する', () => {
    const bad = makePlan([
      { at: 300, kind: 'obstacle', id: 'electricLaser', x: 120, w: 240 },
      { at: 300, kind: 'obstacle', id: 'paperPileLarge', x: 300 },
      { at: 900, kind: 'item', id: 'coffee', x: 180 },
    ], 9000);
    const rules = validatePlan(bad).map((i) => i.rule);
    expect(rules).toContain('no-path');
  });

  test('隙間のないレーザー・回復手段の枯渇・短すぎる所要時間を検出する', () => {
    const p = makePlan([{ at: 300, kind: 'obstacle', id: 'electricLaser', x: 180, w: 340 }], 500);
    const rules = validatePlan(p).map((i) => i.rule);
    expect(rules).toContain('laser-gap');
    expect(rules).toContain('no-recovery');
    expect(rules).toContain('duration');
  });

  test('生成が検証に失敗し続けたら、安全な既定パターンに切り替わる', () => {
    let calls = 0;
    const r = generateStageDetailed(sd(5, 'window'), () => {
      calls++;
      return [{ rule: 'test', message: '常に失敗' }];
    });
    expect(calls).toBe(MAX_ATTEMPTS);
    expect(r.plan.usedFallback).toBe(true);
    expect(r.plan.final.sections[0]).toContain('final-window');
  });

  test('安全な既定パターン自体も検証に通り、全ゴールでクリアできる', () => {
    for (const g of GOAL_IDS) {
      const p = fallbackPlan(sd(9, g), MAX_ATTEMPTS);
      expect(validatePlan(p)).toEqual([]);
      const w = new GameWorld({ viewWidth: 390, viewHeight: 844, plan: p });
      playWithBot(w);
      expect(w.state).toBe('Cleared');
    }
  });
});

describe('分岐ルート', () => {
  test('看板がプレイヤーの高さに来たとき、左にいれば左のルート、右にいれば右のルートを通る', () => {
    for (const side of ['left', 'right'] as const) {
      const p = generateStage(sd(2024));
      const w = new GameWorld({ viewWidth: 390, viewHeight: 844, plan: p });
      startPlaying(w);
      const x = side === 'left' ? 60 : 300;
      // 看板を通り過ぎるまで、その側にいる（無敵にして障害物は無視）
      expect(
        runUntil(w, () => w.runner.chosenRoute !== null, 60, (ww) => {
          ww.health.invincibleTime = 5;
          return moveTo(ww, x);
        }),
      ).toBe(true);
      expect(w.runner.chosenRoute).toBe(p.branch[side === 'left' ? 0 : 1].route);
      expect(w.sign).not.toBeNull();
    }
  });
});

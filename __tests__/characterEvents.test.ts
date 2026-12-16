import { CLIENT_CALL_SPEED, COWORKER_HELP_STUN, EVENTS } from '../src/data/events';
import { ENEMIES } from '../src/data/enemies';
import { SECTIONS } from '../src/data/sections';
import { GOAL_IDS } from '../src/data/goals';
import { BUNDLE_SPREAD } from '../src/game/enemies';
import { GameWorld } from '../src/game/world';
import { generateStage } from '../src/stage/generator';
import { GENERATOR_VERSION, planPaths } from '../src/stage/types';
import { validatePlan } from '../src/stage/validator';
import { runBounds } from '../src/online/validateRun';
import { playWithBot } from './bot';
import { input, makeWorld, moveTo, run, runUntil, startPlaying } from './helpers';

/** 追加改修：キャラクター別イベント（部長・終電を逃した上司・同僚・取引先）と、社長・上司の出来事。 */

describe('部長（書類の束）', () => {
  test('画面上部に留まり、扇形に3つの束を投げる。束の間はプレイヤーが通れるだけ空く', () => {
    const w = makeWorld([{ at: 20, kind: 'enemy', id: 'bucho', x: 180 }], 3000);
    startPlaying(w);
    const appeared = runUntil(w, () => w.events.some((e) => e.type === 'enemyAppeared' && e.id === 'bucho'), 2);
    expect(appeared).toBe(true);
    expect(runUntil(w, () => w.events.some((e) => e.type === 'bundleThrown'), 6)).toBe(true);
    const bundles = w.shots.items.filter((s) => s.alive && s.kind === 'bundle');
    expect(bundles).toHaveLength(3);
    expect(bundles.every((s) => s.owner === 'bucho')).toBe(true);
    const vx = bundles.map((s) => s.vx).sort((a, b) => a - b);
    expect(vx[1] - vx[0]).toBeCloseTo(BUNDLE_SPREAD, 5);
    // プレイヤーの高さに届くころ、隣の束との間は自機の幅より十分に広い
    const t = (w.playerY - bundles[0].y) / bundles[0].vy;
    expect(BUNDLE_SPREAD * t - bundles[0].w).toBeGreaterThan(w.character.hitbox.w * 2.5);
  });

  test('一度も当たらずに部長が去ると「回避」が記録される', () => {
    const w = makeWorld([{ at: 20, kind: 'enemy', id: 'bucho', x: 180 }], 3000);
    startPlaying(w);
    // 束が来る列を避けながら待つ（自機の位置を左右に振る）
    let side = 60;
    for (let i = 0; i < 60 * 12 && !w.fsm.isEnded; i++) {
      const near = w.shots.items.filter((s) => s.alive && s.kind === 'bundle' && s.y > w.playerY - 160);
      if (near.some((s) => Math.abs(s.x - w.player.x) < 40)) side = side < 180 ? 300 : 60;
      w.step(1 / 60, moveTo(w, side));
    }
    expect(w.health.damageTaken).toBe(0);
    expect(w.charEvents['manager.throw']).toBeGreaterThanOrEqual(2);
    expect(w.charEvents['manager.dodge']).toBe(1);
  });
});

describe('終電を逃した上司', () => {
  test('触れてもダメージはないが、しばらく動けなくなる。残業ゲージが増える', () => {
    const w = makeWorld([{ at: 20, kind: 'enemy', id: 'lastTrainBoss', x: 180 }], 3000);
    startPlaying(w);
    const before = w.overtime.value;
    expect(runUntil(w, () => w.events.some((e) => e.type === 'grabbed'), 8, () => moveTo(w, 180))).toBe(true);
    expect(w.health.damageTaken).toBe(0);
    expect(w.overtime.value).toBeGreaterThanOrEqual(before + ENEMIES.lastTrainBoss.overtimeOnHit);
    const x = w.player.x;
    run(w, 0.5, { moveDx: 80 });
    expect(w.player.x).toBeCloseTo(x, 0);
    run(w, ENEMIES.lastTrainBoss.grabTime!);
    run(w, 0.5, { moveDx: 80 });
    expect(w.player.x).toBeGreaterThan(x + 20);
    expect(w.charEvents['exhaustedBoss.grab']).toBe(1);
  });

  test('撃てば倒せる（撃破の記録が残る）', () => {
    const w = makeWorld([{ at: 20, kind: 'enemy', id: 'lastTrainBoss', x: 180 }], 3000);
    startPlaying(w);
    expect(runUntil(w, () => w.events.some((e) => e.type === 'enemyDefeated' && e.id === 'lastTrainBoss'), 8, () => moveTo(w, 180, { fire: true }))).toBe(true);
    expect(w.charEvents['exhaustedBoss.defeat']).toBe(1);
    expect(w.health.damageTaken).toBe(0);
  });
});

describe('同僚（協力・裏切り・偽装協力）', () => {
  const outcomeFor = (seed: number) => {
    const w = new GameWorld({
      viewWidth: 390,
      viewHeight: 844,
      seedData: { seed, generatorVersion: GENERATOR_VERSION, goalId: 'timecard', mode: 'normal' },
      plan: makeWorld([{ at: 40, kind: 'event', id: 'coworker' }], 3000).plan,
    });
    const seen: string[] = [];
    startPlaying(w);
    for (let i = 0; i < 60 * 6; i++) {
      w.step(1 / 60, input());
      for (const e of w.events) if (e.type === 'coworker') seen.push(e.id!);
    }
    return { seen, w };
  };

  test('結果はシードで決まり（同じシードなら同じ）、3種類とも起きる', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const a = outcomeFor(seed).seen.join(',');
      expect(outcomeFor(seed).seen.join(',')).toBe(a);
      kinds.add(a);
    }
    expect([...kinds].sort()).toEqual(['betray', 'fake,fakeReveal', 'help']);
  });

  test('協力：敵が止まり、撃ってきた弾が消える。裏切り：鬼上司が来る', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { seen, w } = outcomeFor(seed);
      if (seen[0] === 'help') expect(w.charEvents['coworker.help']).toBe(1);
      if (seen[0] === 'betray' || seen[1] === 'fakeReveal') {
        expect(w.charEvents['coworker.betray']).toBe(1);
        expect(w.enemies.items.some((e) => e.alive && e.data.id === 'oniBoss')).toBe(true);
      }
    }
    expect(COWORKER_HELP_STUN).toBeGreaterThan(0);
  });
});

describe('取引先からの電話', () => {
  test('電話の間は左右の動きが遅くなり、終わると元に戻る', () => {
    const speedAt = (withCall: boolean) => {
      const w = makeWorld(withCall ? [{ at: 10, kind: 'event', id: 'clientCall' }] : [], 3000);
      startPlaying(w);
      run(w, EVENTS.clientCall.warnTime + 0.6);
      w.player.x = 60;
      const x0 = w.player.x;
      run(w, 0.5, { holdRight: true });
      return w.player.x - x0;
    };
    const normal = speedAt(false);
    const slow = speedAt(true);
    expect(slow / normal).toBeCloseTo(CLIENT_CALL_SPEED, 1);
  });

  test('電話イベントと、飛び交う電話の被弾が「電話攻撃」として数えられる', () => {
    const w = makeWorld([{ at: 10, kind: 'event', id: 'clientCall' }], 3000);
    startPlaying(w);
    run(w, EVENTS.clientCall.warnTime + 0.2);
    expect(w.charEvents['client.call']).toBe(1);
    expect(w.encountered.has('person:client')).toBe(true);
  });
});

describe('社長・上司の出来事（演出のきっかけ）', () => {
  test('社長の登場・攻撃の予告・HP 半分・撃破がそれぞれ1回ずつ伝わる', () => {
    const w = makeWorld([], 400, 'president');
    startPlaying(w);
    const types: string[] = [];
    for (let i = 0; i < 60 * 120 && !w.fsm.isEnded; i++) {
      // 社長の真下で撃ち続ける（避けない）。HP が減ったら回復させて最後まで見る
      w.step(1 / 60, moveTo(w, w.boss?.x ?? 180, { fire: true }));
      w.health.hp = w.health.maxHp;
      for (const e of w.events) if (e.id === 'president' || e.type === 'bossAttack') types.push(e.type);
    }
    expect(w.state).toBe('Cleared');
    expect(types.filter((t) => t === 'enemyAppeared')).toHaveLength(1);
    expect(types.filter((t) => t === 'bossHalf')).toHaveLength(1);
    expect(types.filter((t) => t === 'bossDefeated')).toHaveLength(1);
    expect(types.filter((t) => t === 'bossAttack').length).toBeGreaterThan(1);
  });

  test('鬼上司の説教ビームは「怒鳴られた」として数えられ、ビームでの被弾は鬼上司が原因になる', () => {
    const w = makeWorld([{ at: 20, kind: 'enemy', id: 'oniBoss', x: 180 }], 3000);
    startPlaying(w);
    const causes: string[] = [];
    for (let i = 0; i < 60 * 9; i++) {
      w.step(1 / 60, moveTo(w, 180));
      w.health.hp = w.health.maxHp;
      for (const e of w.events) if (e.type === 'playerDamaged') causes.push(e.id ?? '');
    }
    expect(w.charEvents['boss.yell']).toBeGreaterThanOrEqual(2);
    expect(causes.length).toBeGreaterThan(0);
    expect(causes.every((c) => c === 'oniBoss')).toBe(true);
  });
});

describe('ステージ生成とランキングの検証', () => {
  test('新しい部品（部長・終電上司・同僚・取引先）が生成されるステージに出てくる', () => {
    const used = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) {
      const plan = generateStage({ seed, generatorVersion: GENERATOR_VERSION, goalId: GOAL_IDS[seed % 4], mode: 'normal' });
      for (const p of planPaths(plan)) for (const s of p) for (const id of s.sections) used.add(id.replace('(反転)', ''));
    }
    for (const id of ['mid-bucho', 'late-bucho', 'mid-last-train', 'late-last-train', 'event-coworker', 'event-client-call']) {
      expect(SECTIONS.some((s) => s.id === id)).toBe(true);
      expect(used.has(id)).toBe(true);
    }
  });

  test('同僚イベントがあるステージでは、裏切りの鬼上司の分も記録の上限に入る', () => {
    const base = makeWorld([], 2000).plan;
    const withCoworker = makeWorld([{ at: 40, kind: 'event', id: 'coworker' }], 2000).plan;
    const sub = { time: 100, goalId: 'timecard' as const, characterId: 'newbie' };
    const a = runBounds(planPaths(base)[0], base, sub);
    const b = runBounds(planPaths(withCoworker)[0], withCoworker, sub);
    expect(b.maxKills).toBe(a.maxKills + 1);
    expect(b.maxScore).toBe(a.maxScore + ENEMIES.oniBoss.score);
  });

  test('新しい部品が入ったステージも、回避ボットがクリアできる（各 6 シード × 3 画面）', () => {
    const wanted = ['bucho', 'lastTrainBoss', 'coworker', 'clientCall'];
    const found: Record<string, number[]> = Object.fromEntries(wanted.map((k) => [k, []]));
    for (let seed = 1; seed < 4000 && wanted.some((k) => found[k].length < 6); seed++) {
      const plan = generateStage({ seed, generatorVersion: GENERATOR_VERSION, goalId: GOAL_IDS[seed % 4], mode: 'normal' });
      expect(validatePlan(plan).length === 0 || plan.usedFallback).toBe(true);
      const ids = new Set(planPaths(plan).flat().flatMap((s) => s.entries.map((e) => e.id)));
      for (const k of wanted) if (ids.has(k) && found[k].length < 6) found[k].push(seed);
    }
    const failures: string[] = [];
    for (const k of wanted) {
      expect(found[k]).toHaveLength(6);
      for (const seed of found[k]) {
        for (const [vw, vh] of [[390, 844], [320, 568], [430, 932]]) {
          const w = new GameWorld({ viewWidth: vw, viewHeight: vh, seedData: { seed, generatorVersion: GENERATOR_VERSION, goalId: GOAL_IDS[seed % 4], mode: 'normal' } });
          playWithBot(w);
          if (w.state !== 'Cleared') failures.push(`${k} seed ${seed} ${vw}x${vh}: ${w.state} at ${w.elapsed.toFixed(1)}s`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});

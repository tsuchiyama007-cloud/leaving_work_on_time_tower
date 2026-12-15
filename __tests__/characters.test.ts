import { CHARACTERS, CHARACTER_IDS } from '../src/data/characters';
import { GOAL_IDS } from '../src/data/goals';
import { GameWorld } from '../src/game/world';
import { GENERATOR_VERSION } from '../src/stage/types';
import { playWithBot } from './bot';
import { input, makePlan, run, runUntil, startPlaying } from './helpers';

const world = (characterId: string, entries: Parameters<typeof makePlan>[0] = []) =>
  new GameWorld({ viewWidth: 390, viewHeight: 844, characterId, plan: makePlan(entries, 9000) });

describe('キャラクター性能（GAME_SPEC 5.1）', () => {
  test('HP・攻撃力・特殊能力がキャラクターごとに違う', () => {
    expect(world('newbie').health.maxHp).toBe(3);
    expect(world('manager').health.maxHp).toBe(4);
    expect(world('legend').health.maxHp).toBe(2);
    expect(world('clerk').attack.attackMultiplier).toBeCloseTo(0.9);
    expect(world('manager').attack.attackMultiplier).toBeCloseTo(1.1);
    expect(world('clerk').ability.data.effect).toBe('magnet');
    expect(world('manager').ability.data.effect).toBe('stun');
    expect(world('legend').ability.data.effect).toBe('dash');
  });

  test('書類整理（事務員）：画面内のコインを吸い寄せる', () => {
    const coins = [0, 10, 20].map((d) => ({ at: d, kind: 'item' as const, id: 'coin', x: 40 + d }));
    const w = world('clerk', coins);
    startPlaying(w);
    run(w, 1);
    const before = w.items.items.map((i) => i.x);
    w.step(1 / 60, input({ ability: true }));
    run(w, 1);
    expect(w.coins).toBe(3);
    expect(before.every((x) => x < 120)).toBe(true);
  });

  test('根回し（中間管理職）：近くの敵が止まる。遠くの敵は止まらない', () => {
    const w = world('manager', [
      { at: 0, kind: 'enemy', id: 'salesman', x: 180 },
      { at: 0, kind: 'enemy', id: 'oniBoss', x: 60 },
    ]);
    startPlaying(w);
    expect(runUntil(w, () => w.enemies.items[0].y > w.playerY - 150, 6)).toBe(true);
    w.step(1 / 60, input({ ability: true }));
    const near = w.enemies.items.find((e) => e.data.id === 'salesman')!;
    const far = w.enemies.items.find((e) => e.data.id === 'oniBoss')!;
    expect(near.stun).toBeGreaterThan(0);
    const y = near.y;
    run(w, 1);
    expect(near.y).toBe(y);
    expect(far.stun).toBe(0);
  });

  test('退社ダッシュ（伝説の定時退社マン）：速く動けて、ぶつかっても平気', () => {
    const wall = [0, 60, 120].flatMap((at) => [60, 180, 300].map((x) => ({ at, kind: 'obstacle' as const, id: 'paperPileLarge', x })));
    const w = world('legend', wall);
    startPlaying(w);
    expect(runUntil(w, () => w.obstacles.items.some((o) => o.y > w.playerY - 70), 8)).toBe(true);
    w.step(1 / 60, input({ ability: true, moveDx: 150 }));
    const x0 = w.player.x;
    run(w, 0.2, { moveDx: 0 });
    // 通常の最高速度（600）より速く動いている
    expect((w.player.x - x0) / 0.2).toBeGreaterThan(CHARACTERS.legend.moveSpeed);
    run(w, 1.0);
    expect(w.health.damageTaken).toBe(0);
  });

  test('能力の発動中に倒した敵は、実績用に数える', () => {
    const w = world('newbie', [{ at: 0, kind: 'enemy', id: 'phone', from: 'left' }, { at: 0, kind: 'enemy', id: 'salesman', x: 180 }]);
    startPlaying(w);
    w.step(1 / 60, input({ ability: true }));
    run(w, 1.9, { fire: true });
    expect(w.abilityKills).toBe(w.kills);
  });

  test('プレイ結果に、実績・図鑑用の記録が入る（失敗時も）', () => {
    const w = world('newbie', [
      { at: 0, kind: 'enemy', id: 'salesman', x: 180 },
      { at: 0, kind: 'item', id: 'coin', x: 60 },
      ...[300, 360, 420, 480, 540, 600, 660, 720].map((at) => ({ at, kind: 'obstacle' as const, id: 'paperPileLarge', x: 180 })),
    ]);
    startPlaying(w);
    run(w, 20, { fire: true });
    const r = w.result!;
    expect(r.cleared).toBe(false);
    expect(r.stats.defeated.salesman).toBe(1);
    expect(r.stats.encountered).toEqual(expect.arrayContaining(['enemy:salesman', 'item:coin', 'obstacle:paperPileLarge']));
    expect(r.stats.shotsFired).toBeGreaterThan(0);
    expect(r.stats.progress).toBeGreaterThan(0);
    expect(r.stats.progress).toBeLessThan(1);
  });
});

describe('どのキャラクターでも、全ゴールをクリアできる', () => {
  test.each(CHARACTER_IDS.map((c) => [c]))('%s', (characterId) => {
    const failures: string[] = [];
    for (const goalId of GOAL_IDS) {
      for (let i = 1; i <= 8; i++) {
        const seed = (i * 40503 + characterId.length * 7) >>> 0;
        const w = new GameWorld({
          viewWidth: 390,
          viewHeight: 844,
          characterId,
          seedData: { seed, generatorVersion: GENERATOR_VERSION, goalId, mode: 'normal' },
        });
        playWithBot(w);
        if (w.state !== 'Cleared') failures.push(`${goalId} seed ${seed}: ${w.state} at ${w.elapsed.toFixed(1)}s`);
      }
    }
    expect(failures).toEqual([]);
  });
});

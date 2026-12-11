import { READY_DURATION, WORLD_WIDTH } from '../src/game/config';
import { INVINCIBLE_AFTER_HIT } from '../src/game/player';
import { formatDiff, formatTime } from '../src/game/result';
import { input, makeWorld, moveTo, run, runUntil, startPlaying } from './helpers';

describe('開始・イントロ', () => {
  test('2秒以内に操作可能（Playing）になる', () => {
    const w = makeWorld();
    expect(READY_DURATION).toBeLessThanOrEqual(2);
    run(w, 2);
    expect(w.state).toBe('Playing');
  });

  test('イントロ中はタイマーが進まない', () => {
    const w = makeWorld();
    run(w, 1);
    expect(w.elapsed).toBe(0);
  });
});

describe('左右移動', () => {
  test('大きくドラッグしても画面外へ出ない', () => {
    const w = makeWorld();
    startPlaying(w);
    run(w, 1, { moveDx: -1000 });
    expect(w.player.x).toBe(w.player.minX);
    expect(w.player.x).toBeGreaterThanOrEqual(w.character.size.w / 2);
    run(w, 1, { moveDx: 1000 });
    expect(w.player.x).toBe(w.player.maxX);
    expect(w.player.x).toBeLessThanOrEqual(WORLD_WIDTH - w.character.size.w / 2);
  });

  test('ドラッグした分だけ滑らかに動く', () => {
    const w = makeWorld();
    startPlaying(w);
    const x0 = w.player.x;
    w.step(1 / 60, input({ moveDx: 60 }));
    expect(w.player.x).toBeGreaterThan(x0);
    expect(w.player.x).toBeLessThan(x0 + 60);
    run(w, 0.5);
    expect(w.player.x).toBeCloseTo(x0 + 60, 0);
  });

  test('キーボードの左右押しでも動き、端で止まる', () => {
    const w = makeWorld();
    startPlaying(w);
    run(w, 3, { holdLeft: true });
    expect(w.player.x).toBe(w.player.minX);
  });
});

describe('通常攻撃', () => {
  test('押している間だけ連射する', () => {
    const w = makeWorld();
    startPlaying(w);
    run(w, 1);
    expect(w.attack.projectiles.count).toBe(0);
    let shots = 0;
    for (let i = 0; i < 60; i++) {
      w.step(1 / 60, input({ fire: true }));
      shots += w.events.filter((e) => e.type === 'shoot').length;
    }
    // 発射間隔 0.16 秒 → 1秒で 7 発
    expect(shots).toBeGreaterThanOrEqual(6);
    expect(shots).toBeLessThanOrEqual(7);
  });

  test('弾が敵に当たり、HP 2 の営業マンを2発で倒す', () => {
    const w = makeWorld([{ at: 0, kind: 'enemy', id: 'salesman', x: 180 }]);
    startPlaying(w);
    run(w, 1.5, { fire: true });
    expect(w.kills).toBe(1);
    expect(w.score).toBe(100);
    expect(w.enemies.count).toBe(0);
  });

  test('壊せる書類の山は壊れ、壊せない書類の山は弾を止める', () => {
    const w = makeWorld([{ at: 0, kind: 'obstacle', id: 'paperPileLarge', x: 180 }]);
    startPlaying(w);
    let blocked = 0;
    for (let i = 0; i < 90; i++) {
      w.step(1 / 60, input({ fire: true }));
      blocked += w.events.filter((e) => e.type === 'blocked').length;
    }
    expect(blocked).toBeGreaterThan(0);
    expect(w.obstacles.count).toBe(1);

    const w2 = makeWorld([{ at: 0, kind: 'obstacle', id: 'paperPileSmall', x: 180 }]);
    startPlaying(w2);
    run(w2, 1.5, { fire: true });
    expect(w2.obstaclesDestroyed).toBe(1);
    expect(w2.obstacles.count).toBe(0);
  });

  test('攻撃対象がなくても弾は画面外で回収される（たまり続けない）', () => {
    const w = makeWorld();
    startPlaying(w);
    run(w, 5, { fire: true });
    expect(w.attack.projectiles.count).toBeLessThan(10);
  });
});

describe('被弾・無敵時間', () => {
  const hazards = [0, 60, 120, 180, 240, 300, 360].map((at) => ({ at, kind: 'obstacle' as const, id: 'paperPileLarge', x: 180 }));

  test('障害物に触れると HP が減り、1秒間は追加ダメージを受けない', () => {
    const w = makeWorld(hazards, 5000);
    startPlaying(w);
    expect(runUntil(w, () => w.health.damageTaken > 0, 10)).toBe(true);
    expect(w.health.hp).toBe(2);
    run(w, INVINCIBLE_AFTER_HIT - 0.05);
    expect(w.health.hp).toBe(2);
  });

  test('HP は 0 を下回らず、0 でゲームオーバーになる。その後タイマーは進まない', () => {
    const w = makeWorld(hazards, 5000);
    startPlaying(w);
    run(w, 10);
    expect(w.state).toBe('GameOver');
    expect(w.health.hp).toBe(0);
    expect(w.result?.cleared).toBe(false);
    const t = w.elapsed;
    run(w, 2, { fire: true });
    expect(w.elapsed).toBe(t);
    expect(w.health.hp).toBe(0);
  });
});

describe('ゴール・タイム', () => {
  test('ゴール（タイムカード）に到達して打刻するとクリアになり、その後ゲームオーバーにならない', () => {
    const w = makeWorld([], 1100, 'timecard');
    startPlaying(w);
    expect(runUntil(w, () => w.goal.target !== null && w.goal.phase !== 'target', 40)).toBe(true);
    const tx = w.goal.target!.x;
    expect(runUntil(w, () => w.state === 'Cleared', 5, (ww) => moveTo(ww, tx))).toBe(true);
    expect(w.result!.cleared).toBe(true);
    expect(w.result!.time).toBeGreaterThan(10);
    w.health.applyDamage(1);
    run(w, 1);
    expect(w.state).toBe('Cleared');
  });

  test('一時停止中はタイマーも敵も止まる', () => {
    const w = makeWorld([{ at: 0, kind: 'enemy', id: 'salesman', x: 180 }]);
    startPlaying(w);
    run(w, 0.5);
    w.pause();
    const t = w.elapsed;
    const y = w.enemies.items[0].y;
    run(w, 2);
    expect(w.elapsed).toBe(t);
    expect(w.enemies.items[0].y).toBe(y);
    w.resume();
    run(w, 0.5);
    expect(w.elapsed).toBeGreaterThan(t);
  });

  test('タイム表示の形式', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(65.432)).toBe('1:05.43');
    expect(formatDiff(-1.234)).toBe('-1.23秒');
    expect(formatDiff(0.5)).toBe('+0.50秒');
  });
});

describe('再挑戦', () => {
  test('新しいワールドには前回の HP・敵・タイマー・ゲージが残らない', () => {
    const entries = [{ at: 0, kind: 'enemy' as const, id: 'salesman', x: 180 }];
    const w1 = makeWorld(entries);
    startPlaying(w1);
    run(w1, 3);
    expect(w1.elapsed).toBeGreaterThan(0);
    const w2 = makeWorld(entries);
    expect(w2.state).toBe('Ready');
    expect(w2.elapsed).toBe(0);
    expect(w2.health.hp).toBe(w2.health.maxHp);
    expect(w2.enemies.count).toBe(0);
    expect(w2.kills).toBe(0);
    expect(w2.overtime.value).toBe(0);
    expect(w2.ability.isReady).toBe(true);
  });
});

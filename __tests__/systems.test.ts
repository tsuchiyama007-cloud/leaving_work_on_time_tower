import { PRESIDENT } from '../src/data/boss';
import { MEETING_BOUNDS } from '../src/data/events';
import { HELI_STAY_TIME } from '../src/data/goals';
import { COFFEE_TO_COINS } from '../src/data/items';
import { PresidentBoss } from '../src/game/boss';
import { WORLD_WIDTH } from '../src/game/config';
import { EnemyShots } from '../src/game/enemyShots';
import { newSeed, pickGoal } from '../src/game/goalPicker';
import { OVERTIME } from '../src/game/overtime';
import { Rng } from '../src/game/rng';
import type { GoalId } from '../src/data/types';
import { input, makeWorld, moveTo, run, runUntil, startPlaying } from './helpers';

const wall = (at: number) => [60, 180, 300].map((x) => ({ at, kind: 'obstacle' as const, id: 'paperPileLarge', x }));

describe('特殊能力：有給休暇', () => {
  test('発動すると2秒間無敵になり、クールダウン12秒の間は再発動できない', () => {
    const w = makeWorld([...wall(300), ...wall(420)], 6000);
    startPlaying(w);
    // 壁が近づいたところで発動
    expect(runUntil(w, () => w.obstacles.items.some((o) => o.y > w.playerY - 90), 10)).toBe(true);
    w.step(1 / 60, input({ ability: true }));
    expect(w.ability.isActive).toBe(true);
    expect(w.events.some((e) => e.type === 'ability')).toBe(true);
    run(w, 1.95);
    expect(w.health.damageTaken).toBe(0);
    run(w, 0.1);
    expect(w.ability.isActive).toBe(false);
    w.step(1 / 60, input({ ability: true }));
    expect(w.ability.isActive).toBe(false);
    expect(w.ability.cooldownLeft).toBeGreaterThan(9);
    expect(w.ability.cooldownLeft).toBeLessThanOrEqual(12);
  });

  test('有給チケットでクールダウンが即時回復する', () => {
    const w = makeWorld([{ at: 50, kind: 'item', id: 'paidTicket', x: 180 }]);
    startPlaying(w);
    w.step(1 / 60, input({ ability: true }));
    expect(w.ability.isReady).toBe(false);
    run(w, 7);
    expect(w.itemsCollected).toBe(1);
    expect(w.ability.cooldownLeft).toBe(0);
  });
});

describe('アイテム', () => {
  const pick = (id: string) => {
    const w = makeWorld([{ at: 50, kind: 'item', id, x: 180 }]);
    startPlaying(w);
    return w;
  };

  test('回復コーヒー：HP を1回復。HP 最大ならコインに変換', () => {
    const w = pick('coffee');
    w.health.hp = 2;
    run(w, 7);
    expect(w.health.hp).toBe(3);
    const w2 = pick('coffee');
    run(w2, 7);
    expect(w2.health.hp).toBe(3);
    expect(w2.coins).toBe(COFFEE_TO_COINS);
  });

  test('定時退社許可証：残業ゲージが減る', () => {
    const w = pick('permit');
    w.overtime.value = 60;
    run(w, 7);
    expect(w.overtime.value).toBeLessThan(40);
  });

  test('交通費精算コイン・パワー書類・シールド社員証', () => {
    const c = pick('coin');
    run(c, 7);
    expect(c.coins).toBe(1);

    const p = pick('powerPaper');
    run(p, 7);
    expect(p.powerLeft).toBeGreaterThan(0);
    expect(p.attack.attackMultiplier).toBeGreaterThan(1);

    const s = makeWorld([{ at: 50, kind: 'item', id: 'shieldCard', x: 180 }, ...wall(800)], 6000);
    startPlaying(s);
    run(s, 7);
    expect(s.health.shield).toBe(true);
    expect(runUntil(s, () => s.events.some((e) => e.type === 'shielded'), 10)).toBe(true);
    expect(s.health.hp).toBe(3);
    expect(s.health.shield).toBe(false);
  });
});

describe('残業ゲージ', () => {
  test('時間で増え、100 で強制残業モード。一定時間で戻り、それだけでゲームオーバーにはならない', () => {
    const w = makeWorld([], 30000);
    startPlaying(w);
    run(w, 10);
    expect(w.overtime.value).toBeCloseTo(OVERTIME.perSecond * 10, 0);
    w.overtime.value = 99.9;
    expect(runUntil(w, () => w.overtime.forced, 1)).toBe(true);
    expect(w.notice?.title).toContain('強制残業');
    run(w, OVERTIME.forcedDuration + 0.2);
    expect(w.overtime.forced).toBe(false);
    expect(w.overtime.value).toBeLessThanOrEqual(OVERTIME.afterForced + 1);
    expect(w.state).toBe('Playing');
  });

  test('強制残業中は、敵・障害物が追加で出る', () => {
    const w = makeWorld([], 30000);
    startPlaying(w);
    w.overtime.value = 99.9;
    run(w, 6);
    expect(w.enemies.count + w.obstacles.count).toBeGreaterThan(0);
  });

  test('残業時計の範囲内では速く増え、時計を壊すと止まる', () => {
    const w = makeWorld([{ at: 0, kind: 'obstacle', id: 'overtimeClock', x: 300 }], 9000);
    startPlaying(w);
    expect(runUntil(w, () => w.inOvertimeAura, 10, (ww) => moveTo(ww, 300))).toBe(true);
    const v = w.overtime.value;
    run(w, 0.3, { moveDx: 0 });
    expect(w.overtime.value - v).toBeGreaterThan(OVERTIME.auraPerSecond * 0.2);

    // 遠くから撃って壊すと、範囲の効果はなくなる
    const w2 = makeWorld([{ at: 0, kind: 'obstacle', id: 'overtimeClock', x: 300 }], 9000);
    startPlaying(w2);
    expect(runUntil(w2, () => w2.obstaclesDestroyed === 1, 6, (ww) => moveTo(ww, 300, { fire: true }))).toBe(true);
    run(w2, 3, { moveDx: 0 });
    expect(w2.obstacles.count).toBe(0);
    expect(w2.inOvertimeAura).toBe(false);
  });
});

describe('社内イベント', () => {
  test('予告してから効果が始まる：緊急会議は移動範囲が狭くなり、終わると戻る', () => {
    const w = makeWorld([{ at: 100, kind: 'event', id: 'meeting' }], 9000);
    startPlaying(w);
    expect(runUntil(w, () => w.eventSystem.current !== null, 3)).toBe(true);
    expect(w.eventSystem.current!.phase).toBe('warn');
    expect(w.notice?.title).toContain('緊急会議');
    expect(w.player.minX).toBe(w.player.homeMinX);
    expect(runUntil(w, () => w.eventSystem.isActive('meeting'), 3)).toBe(true);
    expect(w.player.minX).toBe(MEETING_BOUNDS.min);
    run(w, 1, { moveDx: -500 });
    expect(w.player.x).toBe(MEETING_BOUNDS.min);
    expect(runUntil(w, () => w.eventSystem.current === null, 8)).toBe(true);
    expect(w.player.minX).toBe(w.player.homeMinX);
  });

  test('有給却下：効果中はクールダウンが進まない', () => {
    const w = makeWorld([{ at: 100, kind: 'event', id: 'paidLeaveDenied' }], 9000);
    startPlaying(w);
    w.step(1 / 60, input({ ability: true }));
    expect(runUntil(w, () => w.eventSystem.isActive('paidLeaveDenied'), 4)).toBe(true);
    const cd = w.ability.cooldownLeft;
    run(w, 3);
    expect(w.ability.cooldownLeft).toBe(cd);
  });

  test('定時チャイム：光る場所を通るとボーナス', () => {
    const w = makeWorld([{ at: 50, kind: 'event', id: 'chime' }, { at: 60, kind: 'item', id: 'chimeBonus', x: 270 }]);
    startPlaying(w);
    expect(runUntil(w, () => w.coins > 0, 10, (ww) => moveTo(ww, 270))).toBe(true);
    expect(w.coins).toBe(10);
  });
});

describe('コーヒーの池', () => {
  test('上にいると滑る（指を止めても少し動き続ける）', () => {
    const w = makeWorld([{ at: 0, kind: 'obstacle', id: 'coffeePool', x: 180 }]);
    startPlaying(w);
    expect(runUntil(w, () => w.player.slippery, 8)).toBe(true);
    run(w, 0.3, { moveDx: 20 });
    const x = w.player.x;
    w.step(1 / 60, input());
    w.step(1 / 60, input());
    expect(Math.abs(w.player.vx)).toBeGreaterThan(5);
    expect(w.player.x).not.toBe(x);
    expect(w.health.damageTaken).toBe(0);
  });
});

describe('敵の攻撃は必ず予告がある', () => {
  test('説教ビームは予告中は当たらず、作動すると当たる', () => {
    const w = makeWorld([], 9000);
    startPlaying(w);
    w.shots.spawnBeam(w.player.x, 100, 30, 0.9, 0.5);
    run(w, 0.8);
    expect(w.health.damageTaken).toBe(0);
    run(w, 0.3);
    expect(w.health.damageTaken).toBe(1);
  });

  test('社長の書類の雨は、隣り合う2列分の隙間を必ず空ける（全面を覆わない）', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const shots = new EnemyShots(700);
      const boss = new PresidentBoss(shots, new Rng(seed));
      let prev = boss.phase;
      for (let i = 0; i < 1200; i++) {
        boss.update(1 / 60, 180);
        if (boss.phase === 'warn' && prev !== 'warn') {
          // 攻撃が始まった瞬間：出たものはすべて予告中
          for (const s of shots.items.filter((x) => x.age === 0)) expect(s.warn).toBeGreaterThan(0.5);
          if (boss.attack === 'rain') {
            const xs = [...boss.marks].sort((a, b) => a - b);
            const gaps = [xs[0], ...xs.slice(1).map((x, j) => x - xs[j]), WORLD_WIDTH - xs[xs.length - 1]];
            // 書類（幅 26）の間か画面端に、プレイヤー（幅 22）が余裕を持って通れる隙間がある
            expect(Math.max(...gaps)).toBeGreaterThanOrEqual(36 * 2.5 - 1);
          }
        }
        prev = boss.phase;
      }
    }
  });
});

describe('4種類のゴール', () => {
  test('屋上ヘリ：ヘリポートに1秒留まるとクリア（離れるとやり直し）', () => {
    const w = makeWorld([], 300, 'helicopter');
    startPlaying(w);
    expect(runUntil(w, () => w.goal.target !== null && w.goal.phase !== 'target', 30, (ww) => moveTo(ww, 40))).toBe(true);
    const tx = w.goal.target!.x;
    // 一度乗ってすぐ離れる
    runUntil(w, () => w.goal.phase === 'finishing', 3, (ww) => moveTo(ww, tx, { moveDx: (tx - ww.player.x) }));
    run(w, HELI_STAY_TIME * 0.4, { moveDx: 0 });
    run(w, 0.6, { moveDx: tx < 180 ? 400 : -400 });
    expect(w.goal.progress).toBe(0);
    expect(w.state).toBe('Playing');
    w.health.invincibleTime = 99;
    expect(runUntil(w, () => w.state === 'Cleared', 8, (ww) => moveTo(ww, ww.goal.target!.x))).toBe(true);
    expect(w.result!.goalType).toBe('helicopter');
  });

  test('窓から緊急脱出：パラシュートがないと飛べず、拾うと脱出→回避してクリア', () => {
    const w = makeWorld([], 300, 'window');
    startPlaying(w);
    expect(runUntil(w, () => w.goal.target !== null && w.goal.phase !== 'target', 30)).toBe(true);
    const tx = w.goal.target!.x;
    expect(runUntil(w, () => w.items.items.some((i) => i.data.id === 'parachute'), 5, (ww) => moveTo(ww, tx))).toBe(true);
    expect(w.notice?.title).toContain('パラシュートがない');
    expect(w.goal.phase).toBe('arrived');
    const para = w.items.items.find((i) => i.data.id === 'parachute')!;
    expect(runUntil(w, () => w.goal.hasParachute, 5, (ww) => moveTo(ww, para.x))).toBe(true);
    w.health.invincibleTime = 99;
    expect(runUntil(w, () => w.state === 'Cleared', 10, (ww) => moveTo(ww, tx))).toBe(true);
  });

  test('タイムカード：端末に触れると打刻（打刻中は無敵）→クリア', () => {
    const w = makeWorld([], 300, 'timecard');
    startPlaying(w);
    expect(runUntil(w, () => w.goal.phase === 'finishing', 30, (ww) => moveTo(ww, ww.goal.target?.x ?? 180))).toBe(true);
    expect(w.health.isInvincible).toBe(true);
    expect(runUntil(w, () => w.state === 'Cleared', 2)).toBe(true);
  });

  test('社長撃破：ボスの HP を 0 にするとクリア。ボス戦中もスクロールは続く', () => {
    const w = makeWorld([], 300, 'president');
    startPlaying(w);
    expect(runUntil(w, () => w.boss !== null, 30)).toBe(true);
    expect(w.scrollSpeed).toBeGreaterThan(0);
    w.health.invincibleTime = 999;
    expect(runUntil(w, () => w.state === 'Cleared', 60, (ww) => moveTo(ww, ww.boss!.x, { fire: true }))).toBe(true);
    expect(w.boss!.hp).toBe(0);
    expect(w.result!.score).toBeGreaterThanOrEqual(PRESIDENT.score);
  });
});

describe('ゴールの抽選', () => {
  test('直前と同じゴールは出にくい', () => {
    const rng = new Rng(3);
    const history: GoalId[] = [];
    let repeats = 0;
    for (let i = 0; i < 400; i++) {
      const g = pickGoal(history, () => rng.next());
      if (g === history[history.length - 1]) repeats++;
      history.push(g);
    }
    expect(repeats).toBeLessThan(40); // 均等なら約 100 回
    expect(new Set(history).size).toBe(4);
  });

  test('新しいシードは 32 ビットの整数', () => {
    expect(newSeed(() => 0.999999)).toBeLessThanOrEqual(0xffffffff);
    expect(Number.isInteger(newSeed(Math.random))).toBe(true);
  });
});

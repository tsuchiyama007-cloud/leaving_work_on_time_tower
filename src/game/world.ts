import { DASH_SPEED_SCALE, MAGNET_SPEED, STUN_RADIUS } from '../data/abilities';
import { CHARACTERS, DEFAULT_CHARACTER_ID } from '../data/characters';
import { PRESIDENT } from '../data/boss';
import { ENEMIES } from '../data/enemies';
import {
  CLIENT_CALL_SPEED,
  COWORKER_BETRAY_OVERTIME,
  COWORKER_FAKE_DELAY,
  COWORKER_HELP_STUN,
  COWORKER_OUTCOMES,
  MEETING_BOUNDS,
} from '../data/events';
import { GOALS } from '../data/goals';
import { COFFEE_TO_COINS, ITEMS, POWER_MULTIPLIER } from '../data/items';
import { OBSTACLES } from '../data/obstacles';
import { ROUTES } from '../data/routes';
import type { CharacterData, EventId, RouteType } from '../data/types';
import { WEAPONS } from '../data/weapons';
import { generateStage } from '../stage/generator';
import { StageRunner } from '../stage/runner';
import { GENERATOR_VERSION, type PlanEntry, type StagePlan, type StageSeedData } from '../stage/types';
import { PlayerAbility } from './ability';
import { PresidentBoss } from './boss';
import { overlaps } from './collision';
import {
  DESPAWN_MARGIN,
  PLAYER_OFFSET_FROM_BOTTOM,
  READY_DURATION,
  SCROLL_SPEED,
  WORLD_WIDTH,
  worldHeightFor,
} from './config';
import { createEnemy, damageEnemy, enemyIsSolid, initEnemy, updateEnemy, type Enemy, type EnemyContext } from './enemies';
import { EnemyShots, shotIsActive } from './enemyShots';
import { EventSystem } from './events';
import { GoalController } from './goal';
import { createItem, initItem, updateItem, type Item } from './items';
import {
  createObstacle,
  damageObstacle,
  initObstacle,
  obstacleCatchesBullets,
  obstacleIsHazard,
  sideSpawnX,
  updateObstacle,
  type Obstacle,
} from './obstacles';
import { OVERTIME, OvertimeGauge } from './overtime';
import { PlayerController, PlayerHealth } from './player';
import { Pool } from './pool';
import { PlayerAttack } from './projectiles';
import { CLEAR_BONUS, type RunResult } from './result';
import { Rng } from './rng';
import { GameStateMachine } from './stateMachine';
import type { Box, GameEvent, GameEventType, GameState, InputFrame } from './types';

export interface WorldOptions {
  viewWidth: number;
  viewHeight: number;
  characterId?: string;
  /** ステージの入力（シード・ゴール）。省略時はシード 1・タイムカード。 */
  seedData?: StageSeedData;
  /** 生成済みのステージ（テスト用。省略時は seedData から生成）。 */
  plan?: StagePlan;
}

/** 画面に出すお知らせ（イベント予告・分岐・強制残業など）。 */
export interface Notice {
  title: string;
  body: string;
  left: number;
  tone: 'info' | 'warn' | 'good';
}

/** 分岐の看板。 */
export interface BranchSign {
  y: number;
  left: RouteType;
  right: RouteType;
}

/** 鬼上司が画面に留まる高さ。 */
const HOVER_Y = 150;
/** 強制残業中の追加出現の間隔（秒）。 */
const FORCED_SPAWN_INTERVAL = 2.4;

/**
 * 1プレイ分のゲーム世界（RunManager の役割）。表示や入力の取り方には依存しない。
 * 同じ StageSeedData と同じ入力なら、どの端末でも同じ結果になる（乱数はシードから作る）。
 * 再挑戦のときは新しく作り直すので、前回の HP・敵・タイマーは残らない。
 */
export class GameWorld {
  readonly width = WORLD_WIDTH;
  readonly height: number;
  readonly character: CharacterData;
  readonly seedData: StageSeedData;
  readonly plan: StagePlan;

  readonly fsm = new GameStateMachine();
  readonly player: PlayerController;
  readonly health: PlayerHealth;
  readonly attack: PlayerAttack;
  readonly ability: PlayerAbility;
  readonly overtime = new OvertimeGauge();
  readonly eventSystem = new EventSystem();
  readonly goal: GoalController;
  readonly runner: StageRunner;
  readonly shots: EnemyShots;
  readonly enemies = new Pool<Enemy>(createEnemy);
  readonly obstacles = new Pool<Obstacle>(createObstacle);
  readonly items = new Pool<Item>(createItem);
  boss: PresidentBoss | null = null;
  sign: BranchSign | null = null;
  notice: Notice | null = null;

  /** プレイ時間（Playing 中だけ進む）。 */
  elapsed = 0;
  /** イントロの残り時間。 */
  readyTimer = READY_DURATION;
  /** スクロール距離。 */
  distance = 0;
  /** 今のスクロール速度（ゴールで止まる）。 */
  scrollSpeed = SCROLL_SPEED;
  kills = 0;
  obstaclesDestroyed = 0;
  itemsCollected = 0;
  coins = 0;
  score = 0;
  /** パワー書類の残り時間。 */
  powerLeft = 0;
  /** 残業時計の範囲にいるか（表示用）。 */
  inOvertimeAura = false;
  /** 直近のステップで起きた出来事（表示・効果音用）。ステップの最初に空にする。 */
  readonly events: GameEvent[] = [];
  /** 実績・図鑑用の記録。 */
  shotsFired = 0;
  abilityKills = 0;
  readonly defeated: Record<string, number> = {};
  readonly destroyed: Record<string, number> = {};
  readonly encountered = new Set<string>();
  /** 人物ごとの出来事の回数（遭遇記録・実績用）。'boss.yell' のような形。 */
  readonly charEvents: Record<string, number> = {};

  private readonly rng: Rng;
  private forcedSpawnTimer = 0;
  private goalHazardTimer = 0;
  private parachuteCooldown = 0;
  /** 終電上司に捕まって動けない残り時間。 */
  grabLeft = 0;
  /** 同僚の偽装協力：裏切りがばれるまでの残り時間（0 なら予定なし）。 */
  private coworkerFakeLeft = 0;
  /** 部長の束に当たったか（部長が去るときに「回避」を数える）。 */
  private buchoHurt = false;
  private bossPhase: string | null = null;
  private bossHalfSent = false;
  private finishedResult: RunResult | null = null;
  private readonly hitbox: Box = { x: 0, y: 0, w: 0, h: 0 };
  private readonly tmpBox: Box = { x: 0, y: 0, w: 0, h: 0 };

  constructor(options: WorldOptions) {
    this.height = worldHeightFor(options.viewWidth, options.viewHeight);
    this.character = CHARACTERS[options.characterId ?? DEFAULT_CHARACTER_ID];
    this.seedData = options.seedData ??
      options.plan?.seedData ?? { seed: 1, generatorVersion: GENERATOR_VERSION, goalId: 'timecard', mode: 'normal' };
    this.plan = options.plan ?? generateStage(this.seedData);
    this.rng = new Rng((this.seedData.seed ^ 0x5bd1e995) >>> 0);
    this.player = new PlayerController(this.character, this.height - PLAYER_OFFSET_FROM_BOTTOM);
    this.health = new PlayerHealth(this.character.maxHp);
    this.attack = new PlayerAttack(WEAPONS[this.character.weaponId], this.character.attackMultiplier);
    this.ability = new PlayerAbility(this.character.abilityId);
    this.goal = new GoalController(this.seedData.goalId);
    this.shots = new EnemyShots(this.height);
    this.runner = new StageRunner(
      this.plan,
      {
        spawn: (e) => this.spawnEntry(e),
        showBranchSign: (left, right) => {
          this.sign = { y: -20, left, right };
          this.setNotice('分岐！', `左：${ROUTES[left].name}　右：${ROUTES[right].name}`, 4, 'info');
        },
        routeChosen: (route) => {
          this.setNotice(`${ROUTES[route].name}へ！`, routeHint(route), 2, 'good');
          this.emit('routeChosen', this.player.x, this.player.baseY);
        },
        finalReached: () => this.beginGoal(),
      },
      this.player.baseY + 20,
    );
    this.setNotice(GOALS[this.seedData.goalId].name, GOALS[this.seedData.goalId].intro, READY_DURATION + 1.5, 'info');
  }

  get state(): GameState {
    return this.fsm.state;
  }

  /** プレイヤーの表示位置（ノックバック込み）。 */
  get playerY(): number {
    return this.player.baseY + this.health.knockback;
  }

  /** 進行度 0〜1。 */
  get progress(): number {
    if (this.goal.phase !== 'approach') return 1;
    return Math.min(1, this.distance / this.runner.totalLength);
  }

  get result(): RunResult | null {
    return this.finishedResult;
  }

  pause(): boolean {
    return this.fsm.pause();
  }

  resume(): boolean {
    return this.fsm.resume();
  }

  /** 固定時間ステップで1回進める。終了・一時停止中は何もしない。 */
  step(dt: number, input: InputFrame): void {
    this.events.length = 0;
    const state = this.fsm.state;
    if (state === 'Paused' || this.fsm.isEnded) return;
    this.tickNotice(dt);
    if (state === 'Ready') {
      this.readyTimer -= dt;
      if (this.readyTimer <= 0) this.fsm.transition('Playing');
      return;
    }

    this.elapsed += dt;
    const baseY = this.player.baseY;

    // スクロールとステージの進行
    this.scrollSpeed = this.goal.scrollSpeedFor(SCROLL_SPEED, baseY);
    const scrollDy = this.scrollSpeed * dt;
    this.distance += scrollDy;
    this.runner.update(this.distance, this.player.x);
    if (this.goal.moveTarget(scrollDy, baseY)) this.onGoalArrived();
    if (this.sign) {
      this.sign.y += scrollDy;
      if (this.sign.y > this.height + 60) this.sign = null;
    }
    // スクロールが止まっても、残っている危険物は流れていく（画面に居座らないように）
    const hazardScroll = Math.max(this.scrollSpeed, 70);

    this.updateEvent(dt);
    this.updateOvertime(dt);

    // 特殊能力・アイテム効果
    if (input.ability && this.ability.activate()) this.onAbilityActivated();
    this.ability.update(dt);
    this.powerLeft = Math.max(0, this.powerLeft - dt);
    this.attack.attackMultiplier = this.character.attackMultiplier * (this.powerLeft > 0 ? POWER_MULTIPLIER : 1);
    const effect = this.ability.data.effect;
    const abilityOn = this.ability.isActive;
    this.health.extraInvincible =
      (abilityOn && (effect === 'invincible' || effect === 'dash')) ||
      (this.goal.id === 'timecard' && this.goal.phase === 'finishing');

    // プレイヤー
    this.player.slippery = this.isOnSlipZone();
    this.player.wind = this.updateWind(dt);
    this.grabLeft = Math.max(0, this.grabLeft - dt);
    this.player.locked = (this.goal.id === 'timecard' && this.goal.phase === 'finishing') || this.grabLeft > 0;
    const speedScale = (abilityOn && effect === 'dash' ? DASH_SPEED_SCALE : 1) * (this.eventSystem.isActive('clientCall') ? CLIENT_CALL_SPEED : 1);
    this.player.update(dt, input, speedScale);
    this.health.update(dt);
    const py = this.playerY;
    if (this.attack.update(dt, input.fire && !this.player.locked, this.player.x, py - this.character.size.h / 2)) {
      this.emit('shoot', this.player.x, py);
      this.shotsFired++;
    }
    this.attack.move(dt);

    // 敵・障害物・アイテム・敵の攻撃
    const ctx: EnemyContext = {
      scrollSpeed: hazardScroll,
      playerX: this.player.x,
      playerY: py,
      shots: this.shots,
      hoverY: HOVER_Y,
      onAttack: (e) => {
        if (e.data.behavior === 'chaser') {
          // 説教ビーム＝怒鳴られた
          this.count('boss.yell');
        } else {
          this.count('manager.throw');
          this.emit('bundleThrown', e.x, e.y, e.data.id);
        }
      },
    };
    for (const e of this.enemies.items) updateEnemy(e, dt, ctx);
    for (const o of this.obstacles.items) updateObstacle(o, dt, hazardScroll);
    for (const it of this.items.items) updateItem(it, dt, this.scrollSpeed);
    if (abilityOn && effect === 'magnet') this.pullCoins(dt);
    this.shots.update(dt);
    if (this.boss) {
      this.boss.update(dt, this.player.x);
      this.watchBoss();
    }
    this.updateCoworker(dt);
    this.updateForcedSpawns(dt);

    this.resolveProjectileHits();
    this.resolveItemPickups();

    // ゴールを先に判定する（同じステップで被弾死とゴールが重なったら、プレイヤー有利にクリア）
    this.updateGoal(dt);
    if (this.fsm.isEnded) return;

    this.resolvePlayerHits();
    if (this.fsm.isEnded) return;

    this.despawn();
  }

  // ---------------------------------------------------------------- 特殊能力

  private onAbilityActivated(): void {
    this.emit('ability', this.player.x, this.player.baseY);
    if (this.ability.data.effect === 'stun') {
      // 根回し：近くの敵を止める（社長には効かない）
      for (const e of this.enemies.items) {
        if (!e.alive) continue;
        if ((e.x - this.player.x) ** 2 + (e.y - this.player.baseY) ** 2 < STUN_RADIUS * STUN_RADIUS) e.stun = this.ability.data.duration;
      }
    }
  }

  /** 書類整理：画面内のコインを吸い寄せる。 */
  private pullCoins(dt: number): void {
    for (const it of this.items.items) {
      if (!it.alive || it.data.effect !== 'coin' || it.y < -10) continue;
      const dx = this.player.x - it.x;
      const dy = this.player.baseY - it.y;
      const d = Math.hypot(dx, dy);
      if (d < 1) continue;
      const step = Math.min(d, MAGNET_SPEED * dt);
      it.x += (dx / d) * step;
      it.y += (dy / d) * step;
    }
  }

  // ---------------------------------------------------------------- 出現

  private spawnEntry(entry: PlanEntry): void {
    switch (entry.kind) {
      case 'event':
        this.startEvent(entry.id);
        return;
      case 'item': {
        initItem(this.items.spawn(), ITEMS[entry.id], entry.x, -20);
        this.encountered.add(`item:${entry.id}`);
        return;
      }
      case 'enemy': {
        const data = ENEMIES[entry.id];
        if ('from' in entry) {
          const { x, vx } = sideSpawnX(data.size.w, data.sideSpeed, entry.from);
          initEnemy(this.enemies.spawn(), data, x, 70, vx);
          this.onEnemyAppeared(data.id, x);
        } else {
          initEnemy(this.enemies.spawn(), data, entry.x, -data.size.h / 2 - 8);
          this.onEnemyAppeared(data.id, entry.x);
        }
        return;
      }
      case 'obstacle': {
        const data = OBSTACLES[entry.id];
        this.encountered.add(`obstacle:${entry.id}`);
        if ('from' in entry) {
          const { x, vx } = sideSpawnX(data.size.w, data.sideSpeed, entry.from);
          initObstacle(this.obstacles.spawn(), data, x, 40, vx);
        } else {
          const w = 'w' in entry ? entry.w : undefined;
          initObstacle(this.obstacles.spawn(), data, entry.x, -data.size.h / 2 - 8, 0, w);
        }
        return;
      }
    }
  }

  private onEnemyAppeared(id: string, x: number): void {
    this.encountered.add(`enemy:${id}`);
    const person = PERSON_OF_ENEMY[id];
    if (person) {
      this.encountered.add(`person:${person}`);
      this.count(`${person}.appear`);
    }
    if (id === 'bucho') this.buchoHurt = false;
    this.emit('enemyAppeared', x, 60, id);
  }

  /** 強制残業中は、空いている場所に弱い敵・障害物を追加で出す（密度が少し上がる）。 */
  private updateForcedSpawns(dt: number): void {
    if (!this.overtime.forced || this.goal.phase !== 'approach') return;
    this.forcedSpawnTimer -= dt;
    if (this.forcedSpawnTimer > 0) return;
    this.forcedSpawnTimer = FORCED_SPAWN_INTERVAL;
    for (let tries = 0; tries < 6; tries++) {
      const x = this.rng.range(60, WORLD_WIDTH - 60);
      const crowded =
        this.enemies.items.some((e) => e.alive && e.y < 220 && Math.abs(e.x - x) < 90) ||
        this.obstacles.items.some((o) => o.alive && o.y < 220 && Math.abs(o.x - x) < o.hw / 2 + 60);
      if (crowded) continue;
      if (this.rng.next() < 0.6) initObstacle(this.obstacles.spawn(), OBSTACLES.paperPileSmall, x, -28, 0);
      else initEnemy(this.enemies.spawn(), ENEMIES.salesman, x, -35);
      return;
    }
  }

  // ---------------------------------------------------------------- イベント・残業

  private startEvent(id: EventId): void {
    const ev = this.eventSystem.start(id);
    this.encountered.add(`event:${id}`);
    this.setNotice(ev.data.name + '！', ev.data.description, ev.data.warnTime + Math.min(3, ev.data.duration), 'warn');
    this.emit('eventWarn', this.player.x, this.player.baseY);
  }

  private updateEvent(dt: number): void {
    const r = this.eventSystem.update(dt);
    const ev = this.eventSystem.current;
    if (r === 'begin' && ev) {
      this.emit('eventBegin', this.player.x, this.player.baseY, ev.data.id);
      if (ev.data.id === 'meeting') this.player.setBounds(MEETING_BOUNDS.min, MEETING_BOUNDS.max);
      if (ev.data.id === 'paidLeaveDenied') this.ability.paused = true;
      if (ev.data.id === 'coworker') this.beginCoworker();
      if (ev.data.id === 'clientCall') {
        this.encountered.add('person:client');
        this.count('client.call');
      }
    } else if (r === 'end') {
      const id = this.eventSystem.finish();
      if (id === 'meeting') this.player.setBounds(null, null);
      if (id === 'paidLeaveDenied') this.ability.paused = false;
    }
  }

  // ---------------------------------------------------------------- 同僚

  /** 同僚イベント：協力・裏切り・偽装協力のどれになるかはシードの乱数で決める（同じステージなら同じ結果）。 */
  private beginCoworker(): void {
    this.encountered.add('person:coworker');
    const r = this.rng.next();
    if (r < COWORKER_OUTCOMES.help) {
      this.coworkerHelp();
    } else if (r < COWORKER_OUTCOMES.help + COWORKER_OUTCOMES.betray) {
      this.coworkerBetray('betray');
    } else {
      // 偽装協力：いったん助けるふりをして、少しあとで裏切る
      this.count('coworker.fake');
      this.setNotice('同僚「こっちです！」', '助けてくれる…？', COWORKER_FAKE_DELAY, 'good');
      this.emit('coworker', this.player.x, this.player.baseY, 'fake');
      this.coworkerFakeLeft = COWORKER_FAKE_DELAY;
    }
  }

  private updateCoworker(dt: number): void {
    if (this.coworkerFakeLeft <= 0) return;
    this.coworkerFakeLeft -= dt;
    if (this.coworkerFakeLeft <= 0) {
      this.coworkerFakeLeft = 0;
      this.coworkerBetray('fakeReveal');
    }
  }

  private coworkerHelp(): void {
    this.count('coworker.help');
    for (const e of this.enemies.items) if (e.alive) e.stun = Math.max(e.stun, COWORKER_HELP_STUN);
    this.shots.clear();
    this.setNotice('同僚が助けてくれた！', `敵が ${COWORKER_HELP_STUN} 秒止まる`, 2, 'good');
    this.emit('coworker', this.player.x, this.player.baseY, 'help');
  }

  private coworkerBetray(kind: 'betray' | 'fakeReveal'): void {
    this.count('coworker.betray');
    this.setNotice('同僚に裏切られた！', '鬼上司が来る！', 2.5, 'warn');
    this.emit('coworker', this.player.x, this.player.baseY, kind);
    this.handleOvertime(this.overtime.add(COWORKER_BETRAY_OVERTIME));
    if (this.goal.phase === 'approach') {
      const x = this.player.x < WORLD_WIDTH / 2 ? WORLD_WIDTH - 90 : 90;
      initEnemy(this.enemies.spawn(), ENEMIES.oniBoss, x, -ENEMIES.oniBoss.size.h / 2 - 8);
      this.onEnemyAppeared('oniBoss', x);
    }
  }

  // ---------------------------------------------------------------- 社長

  /** 社長の様子の変化を、表示用の出来事として伝える。 */
  private watchBoss(): void {
    const b = this.boss!;
    if (b.phase === 'warn' && this.bossPhase !== 'warn') this.emit('bossAttack', b.x, b.y, b.attack);
    this.bossPhase = b.phase;
    if (!this.bossHalfSent && b.alive && b.hp <= b.maxHp / 2) {
      this.bossHalfSent = true;
      this.emit('bossHalf', b.x, b.y, 'president');
    }
  }

  private updateOvertime(dt: number): void {
    let aura = 0;
    for (const o of this.obstacles.items) {
      if (!o.alive || o.data.effect !== 'overtimeAura') continue;
      const r = o.data.auraRadius ?? 0;
      if ((o.x - this.player.x) ** 2 + (o.y - this.player.baseY) ** 2 < r * r) aura = 1;
    }
    this.inOvertimeAura = aura > 0;
    this.handleOvertime(this.overtime.update(dt, aura));
  }

  private handleOvertime(r: 'start' | 'end' | null): void {
    if (r === 'start') {
      this.forcedSpawnTimer = 1;
      this.setNotice('強制残業モード！', '敵と障害物が増える…', 3, 'warn');
      this.emit('overtimeStart', this.player.x, this.player.baseY);
    } else if (r === 'end') {
      this.setNotice('残業終了', 'ゲージが下がった', 1.5, 'good');
      this.emit('overtimeEnd', this.player.x, this.player.baseY);
    }
  }

  private isOnSlipZone(): boolean {
    const hb = this.playerBox();
    for (const o of this.obstacles.items) {
      if (o.alive && o.data.effect === 'slip' && overlaps(hb, this.box(o.x, o.y, o.hw, o.hh))) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- ゴール

  private beginGoal(): void {
    // 目標の位置はシードから決める（ヘリポート・端末・窓）
    this.goal.begin(this.rng.range(90, WORLD_WIDTH - 90));
    this.encountered.add(`goal:${this.goal.id}`);
    if (this.goal.phase === 'boss') {
      this.encountered.add('enemy:president');
      this.encountered.add('person:president');
      this.count('president.appear');
      this.boss = new PresidentBoss(this.shots, this.rng);
      this.emit('enemyAppeared', WORLD_WIDTH / 2, 60, 'president');
      this.setNotice('巨大社長 出現！', '予告をよく見て避けながら攻撃！', 2.5, 'warn');
      this.emit('warning', WORLD_WIDTH / 2, 100);
    }
  }

  private onGoalArrived(): void {
    this.emit('goalArrived', this.player.x, this.player.baseY);
    const msg: Record<string, string> = {
      helicopter: 'ヘリポートに乗って待て！',
      timecard: '端末に触れて打刻！',
      window: '窓に飛び込め！',
    };
    this.setNotice('ゴール！', msg[this.goal.id] ?? '', 2.5, 'good');
    this.goalHazardTimer = 1.2;
    this.goal.windTimer = 1.5;
  }

  /** ヘリ脱出の横風。予告（矢印）→ 突風 → 静か、を繰り返す。 */
  private updateWind(dt: number): number {
    const g = this.goal;
    if (g.id !== 'helicopter' || (g.phase !== 'arrived' && g.phase !== 'finishing')) return 0;
    g.windTimer -= dt;
    if (g.windWarn > 0) {
      g.windWarn -= dt;
      if (g.windWarn <= 0) g.windTimer = 1.3;
      return 0;
    }
    if (g.windTimer <= 0) {
      if (g.windDir !== 0) {
        // 突風が終わった → 静か
        g.windDir = 0;
        g.windTimer = 1.0;
      } else {
        // 次の突風の予告
        g.windDir = this.rng.next() < 0.5 ? -1 : 1;
        g.windWarn = 0.7;
        this.emit('warning', this.player.x, this.player.baseY);
      }
      return 0;
    }
    return g.windDir * 130;
  }

  private updateGoal(dt: number): void {
    const g = this.goal;
    const halfW = this.character.hitbox.w / 2;
    if (g.phase === 'boss') {
      if (this.boss && !this.boss.alive) this.finish(true);
      return;
    }
    if (g.phase !== 'arrived' && g.phase !== 'finishing') return;

    switch (g.id) {
      case 'helicopter': {
        // 最後の妨害：上から書類が落ちてくる（予告つき）
        this.goalHazardTimer -= dt;
        if (this.goalHazardTimer <= 0) {
          this.goalHazardTimer = 1.5;
          this.shots.spawnRain(this.rng.range(30, WORLD_WIDTH - 30), 230, 0.8);
        }
        if (g.onPad(this.player.x)) {
          g.phase = 'finishing';
          g.progress += dt;
          if (g.progress >= g.stayRequired) this.finish(true);
        } else {
          g.phase = 'arrived';
          g.progress = 0;
        }
        return;
      }
      case 'timecard': {
        if (g.phase === 'arrived' && g.touching(this.player.x, halfW)) {
          g.startFinishing();
          this.health.extraInvincible = true;
          this.player.locked = true;
          if (g.target) this.player.x = g.target.x;
        } else if (g.phase === 'finishing') {
          g.progress -= dt;
          if (g.progress <= 0) this.finish(true);
        }
        return;
      }
      case 'window': {
        if (g.phase === 'arrived') {
          this.parachuteCooldown = Math.max(0, this.parachuteCooldown - dt);
          if (!g.touching(this.player.x, halfW)) return;
          if (g.hasParachute) {
            g.startFinishing();
            this.goalHazardTimer = 0.2;
            this.setNotice('脱出！', '落ちてくる物を避けろ！', 2, 'warn');
          } else if (this.parachuteCooldown <= 0 && !this.items.items.some((i) => i.alive && i.data.effect === 'parachute')) {
            // パラシュートがないと飛べない。近くに落ちているのを拾う
            this.parachuteCooldown = 2;
            const x = this.player.x < WORLD_WIDTH / 2 ? WORLD_WIDTH - 70 : 70;
            initItem(this.items.spawn(), ITEMS.parachute, x, this.player.baseY);
            this.setNotice('パラシュートがない！', '拾ってからもう一度窓へ', 2, 'warn');
          }
          return;
        }
        // 窓の外：落ちてくる物を、隙間を空けて降らせる
        g.progress -= dt;
        this.goalHazardTimer -= dt;
        if (this.goalHazardTimer <= 0 && g.progress > 0.9) {
          this.goalHazardTimer = 1.1;
          const gap = this.rng.int(0, 3);
          for (let lane = 0; lane < 4; lane++) {
            if (lane === gap) continue;
            if (this.rng.next() < 0.45) this.shots.spawnRain(45 + lane * 90, 240, 0.7);
          }
        }
        if (g.progress <= 0) this.finish(true);
        return;
      }
      default:
        return;
    }
  }

  // ---------------------------------------------------------------- 当たり判定

  private resolveProjectileHits(): void {
    for (const p of this.attack.projectiles.items) {
      if (!p.alive) continue;
      for (const e of this.enemies.items) {
        if (!enemyIsSolid(e) || !overlaps(p, this.box(e.x, e.y, e.data.hitbox.w, e.data.hitbox.h))) continue;
        p.alive = false;
        if (damageEnemy(e, p.damage)) {
          this.kills++;
          this.score += e.data.score;
          this.defeated[e.data.id] = (this.defeated[e.data.id] ?? 0) + 1;
          if (this.ability.isActive) this.abilityKills++;
          const person = PERSON_OF_ENEMY[e.data.id];
          if (person) this.count(`${person}.defeat`);
          this.emit('enemyDefeated', e.x, e.y, e.data.id);
        } else {
          this.emit('hitEnemy', p.x, p.y);
        }
        break;
      }
      if (!p.alive) continue;
      const b = this.boss;
      if (b && b.canBeHit && overlaps(p, this.box(b.x, b.y, PRESIDENT.hitbox.w, PRESIDENT.hitbox.h))) {
        p.alive = false;
        if (b.damage(p.damage)) {
          this.score += PRESIDENT.score;
          this.kills++;
          this.defeated.president = (this.defeated.president ?? 0) + 1;
          if (this.ability.isActive) this.abilityKills++;
          this.count('president.defeat');
          this.emit('bossDefeated', b.x, b.y, 'president');
        } else {
          this.emit('bossHit', p.x, p.y);
        }
        continue;
      }
      for (const o of this.obstacles.items) {
        if (!obstacleCatchesBullets(o) || !overlaps(p, this.box(o.x, o.y, o.hw, o.hh))) continue;
        p.alive = false;
        if (!o.data.destructible) {
          this.emit('blocked', p.x, p.y);
        } else if (damageObstacle(o, p.damage)) {
          this.obstaclesDestroyed++;
          this.destroyed[o.data.id] = (this.destroyed[o.data.id] ?? 0) + 1;
          this.score += o.data.score;
          this.emit('obstacleDestroyed', o.x, o.y);
        } else {
          this.emit('hitObstacle', p.x, p.y);
        }
        break;
      }
    }
    this.attack.collect();
  }

  private resolveItemPickups(): void {
    const hb = this.playerBox();
    for (const it of this.items.items) {
      if (!it.alive || !overlaps(hb, this.box(it.x, it.y, it.data.hitbox.w, it.data.hitbox.h))) continue;
      it.alive = false;
      this.itemsCollected++;
      const d = it.data;
      switch (d.effect) {
        case 'heal':
          // HP 最大のときはコインに変換（GAME_SPEC 6.3）
          if (!this.health.heal(d.value)) this.addCoins(COFFEE_TO_COINS);
          break;
        case 'overtimeDown':
          this.handleOvertime(this.overtime.reduce(d.value));
          break;
        case 'abilityRecharge':
          this.ability.recharge();
          break;
        case 'coin':
          this.addCoins(d.value);
          break;
        case 'power':
          this.powerLeft = d.value;
          break;
        case 'shield':
          this.health.shield = true;
          break;
        case 'parachute':
          this.goal.hasParachute = true;
          this.setNotice('パラシュート確保！', '窓から脱出できる', 1.5, 'good');
          break;
        case 'chimeBonus':
          this.addCoins(d.value);
          this.score += 300;
          this.handleOvertime(this.overtime.reduce(20));
          this.setNotice('定時チャイム成功！', 'ボーナス獲得', 1.5, 'good');
          break;
      }
      this.emit('itemPicked', it.x, it.y);
    }
  }

  private resolvePlayerHits(): void {
    if (this.health.isInvincible) return;
    const hb = this.playerBox();
    let hit = false;
    let overtimeAdd = 0;
    let cause = '';
    for (const e of this.enemies.items) {
      if (!enemyIsSolid(e) || !overlaps(hb, this.box(e.x, e.y, e.data.hitbox.w, e.data.hitbox.h))) continue;
      if (e.data.behavior === 'grabber') {
        // ダメージはないが、すがりつかれてしばらく動けない
        if (this.grabLeft <= 0) this.grab(e);
        continue;
      }
      hit = true;
      overtimeAdd = e.data.overtimeOnHit;
      cause = e.data.id;
      break;
    }
    if (!hit) {
      for (const o of this.obstacles.items) {
        if (obstacleIsHazard(o) && overlaps(hb, this.box(o.x, o.y, o.hw, o.hh))) {
          hit = true;
          overtimeAdd = o.data.overtimeOnHit ?? 0;
          cause = o.data.id;
          break;
        }
      }
    }
    if (!hit) {
      for (const s of this.shots.items) {
        if (shotIsActive(s) && overlaps(hb, s)) {
          hit = true;
          if (s.kind === 'beam') overtimeAdd = ENEMIES.oniBoss.overtimeOnHit;
          if (s.owner === 'bucho') {
            overtimeAdd = ENEMIES.bucho.overtimeOnHit;
            this.buchoHurt = true;
          }
          cause = s.owner || s.kind;
          break;
        }
      }
    }
    if (!hit) return;
    // 1ステップで何個に触れていてもダメージは1回（多重ダメージ防止）
    const r = this.health.applyDamage(1);
    if (r === 'shielded') {
      this.emit('shielded', hb.x, hb.y);
    } else if (r === 'damaged') {
      if (cause === 'oniBoss') this.count('boss.hit');
      if (cause === 'phone') this.count('client.call');
      this.emit('playerDamaged', hb.x, hb.y, cause);
      this.handleOvertime(this.overtime.add(OVERTIME.onDamage + overtimeAdd));
      if (this.health.isDead) this.finish(false);
    }
  }

  private grab(e: Enemy): void {
    e.alive = false;
    this.grabLeft = e.data.grabTime ?? 1;
    this.count('exhaustedBoss.grab');
    this.setNotice('捕まった！', '終電を逃した上司にすがりつかれた…', 1.5, 'warn');
    this.emit('grabbed', this.player.x, this.player.baseY, e.data.id);
    this.handleOvertime(this.overtime.add(e.data.overtimeOnHit));
  }

  private despawn(): void {
    const limit = this.height + DESPAWN_MARGIN;
    for (const e of this.enemies.items) if (e.y - e.data.size.h / 2 > limit) e.alive = false;
    // 部長が去った（倒した・帰った）とき、束に一度も当たっていなければ「回避」
    for (const e of this.enemies.items) {
      if (!e.alive && e.data.behavior === 'thrower' && e.thrown > 0 && !this.buchoHurt) this.count('manager.dodge');
    }
    for (const o of this.obstacles.items) if (o.y - o.data.size.h / 2 > limit) o.alive = false;
    for (const it of this.items.items) if (it.y - 30 > limit) it.alive = false;
    this.enemies.releaseWhere(notAlive);
    this.obstacles.releaseWhere(notAlive);
    this.items.releaseWhere(notAlive);
  }

  private finish(cleared: boolean): void {
    if (!this.fsm.transition(cleared ? 'Cleared' : 'GameOver')) return;
    if (cleared) this.score += CLEAR_BONUS + this.goal.data.clearBonus;
    this.goal.phase = cleared ? 'done' : this.goal.phase;
    this.emit(cleared ? 'cleared' : 'gameOver', this.player.x, this.playerY);
    this.finishedResult = {
      cleared,
      time: this.elapsed,
      score: this.score,
      kills: this.kills,
      obstaclesDestroyed: this.obstaclesDestroyed,
      itemsCollected: this.itemsCollected,
      coins: this.coins,
      damageTaken: this.health.damageTaken,
      characterId: this.character.id,
      goalType: this.goal.id,
      route: this.runner.chosenRoute,
      seed: this.seedData.seed,
      generatorVersion: this.seedData.generatorVersion,
      usedFallback: this.plan.usedFallback,
      generatorAttempts: this.plan.attempts,
      mode: this.seedData.mode,
      upgrades: [],
      playedAt: new Date().toISOString(),
      stats: {
        shotsFired: this.shotsFired,
        hpLeft: this.health.hp,
        defeated: { ...this.defeated },
        destroyed: { ...this.destroyed },
        abilityKills: this.abilityKills,
        abilityUses: this.ability.uses,
        encountered: [...this.encountered].sort(),
        charEvents: { ...this.charEvents },
        progress: cleared ? 1 : Math.min(0.99, this.distance / this.runner.totalLength),
      },
    };
  }

  // ---------------------------------------------------------------- 小物

  private addCoins(n: number): void {
    this.coins += n;
    this.score += n * 10;
  }

  private setNotice(title: string, body: string, seconds: number, tone: Notice['tone']): void {
    this.notice = { title, body, left: seconds, tone };
  }

  private tickNotice(dt: number): void {
    if (!this.notice) return;
    this.notice.left -= dt;
    if (this.notice.left <= 0) this.notice = null;
  }

  private emit(type: GameEventType, x: number, y: number, id?: string): void {
    this.events.push(id === undefined ? { type, x, y } : { type, x, y, id });
  }

  private count(key: string): void {
    this.charEvents[key] = (this.charEvents[key] ?? 0) + 1;
  }

  private playerBox(): Box {
    const hb = this.hitbox;
    hb.x = this.player.x;
    hb.y = this.playerY;
    hb.w = this.character.hitbox.w;
    hb.h = this.character.hitbox.h;
    return hb;
  }

  private box(x: number, y: number, w: number, h: number): Box {
    const b = this.tmpBox;
    b.x = x;
    b.y = y;
    b.w = w;
    b.h = h;
    return b;
  }
}

function routeHint(route: RouteType): string {
  if (route === 'safe') return '障害物は少ないが、遠回り';
  if (route === 'danger') return '障害物は多いが、近道';
  return '敵は多いが、コイン・アイテムが豊富';
}

/** 敵の id → 人物（遭遇記録・図鑑の「人物」）。 */
const PERSON_OF_ENEMY: Record<string, string> = {
  oniBoss: 'boss',
  bucho: 'manager',
  lastTrainBoss: 'exhaustedBoss',
};

function notAlive(item: { alive: boolean }): boolean {
  return !item.alive;
}

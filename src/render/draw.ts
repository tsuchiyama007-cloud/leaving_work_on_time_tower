import { PRESIDENT } from '../data/boss';
import { MEETING_BOUNDS } from '../data/events';
import type { RouteType } from '../data/types';
import { ENEMIES } from '../data/enemies';
import { ITEMS } from '../data/items';
import { OBSTACLES } from '../data/obstacles';
import { createEnemy, initEnemy, type Enemy } from '../game/enemies';
import { createItem, initItem } from '../game/items';
import { createObstacle, initObstacle } from '../game/obstacles';
import type { Shot } from '../game/enemyShots';
import type { Item } from '../game/items';
import type { Obstacle } from '../game/obstacles';
import type { GameWorld } from '../game/world';
import type { Effects } from './effects';
import { COLORS, COLORS2 as C } from './palette';
import type { Painter } from './painter';

/** プレイヤーの見た目（キャラクターとスキン）。 */
export interface PlayerLook {
  characterId: string;
  suit: string;
  tie: string;
  shirt: string;
  hair: string;
  accent: string;
}

const DEFAULT_LOOK: PlayerLook = {
  characterId: 'newbie',
  suit: COLORS.suitNavy,
  tie: COLORS.tie,
  shirt: COLORS.shirt,
  hair: COLORS.hair,
  accent: COLORS.suitNavy,
};

/**
 * ゲーム画面を1枚描く。ロジックの状態を読むだけで、変更はしない。
 * 仮素材（図形）で描いている。画像に差し替えるときは各 draw 関数を置き換える（当たり判定には影響しない）。
 */
export function drawWorld(p: Painter, world: GameWorld, fx: Effects, time: number, look: PlayerLook = DEFAULT_LOOK): void {
  p.save();
  if (fx.shake > 0) p.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);

  const escaping = world.goal.id === 'window' && world.goal.phase === 'finishing';
  if (escaping) drawSky(p, world, time);
  else drawBackground(p, world);
  if (world.eventSystem.isActive('meeting') || world.eventSystem.current?.data.id === 'meeting') drawMeeting(p, world);
  if (world.sign) drawSign(p, world);

  if (!escaping && world.goal.target) drawGoalTarget(p, world, time);
  for (const o of world.obstacles.items) if (o.data.behavior === 'zone') drawObstacle(p, world, o, time);
  for (const it of world.items.items) drawItem(p, it, time);
  for (const o of world.obstacles.items) if (o.data.behavior !== 'zone') drawObstacle(p, world, o, time);
  for (const e of world.enemies.items) drawEnemy(p, world, e, time);
  if (world.boss && world.boss.phase !== 'defeated') drawBoss(p, world, time);
  for (const s of world.shots.items) drawShot(p, world, s, time);
  for (const b of world.attack.projectiles.items) drawPaper(p, b.x, b.y, b.age, world.powerLeft > 0);
  drawPlayer(p, world, time, escaping, look);
  if (world.goal.id === 'helicopter' && (world.goal.windDir !== 0 || world.goal.windWarn > 0)) drawWind(p, world, time);
  fx.draw(p);

  p.restore();
  if (world.overtime.forced) p.rect(0, 0, world.width, world.height, C.forced);
  if (fx.damageFlash > 0) {
    p.rect(0, 0, world.width, world.height, `rgba(226,70,59,${(0.35 * fx.damageFlash).toFixed(3)})`);
  }
}

// ---------------------------------------------------------------- 背景

function drawBackground(p: Painter, world: GameWorld): void {
  const { width: w, height: h } = world;
  // 最終区間のヘリ脱出は屋上（コンクリート）
  const roof = world.goal.id === 'helicopter' && world.goal.phase !== 'approach';
  p.rect(0, 0, w, h, roof ? C.roof : COLORS.floor);
  const gap = 80;
  const offset = world.distance % gap;
  for (let y = offset - gap; y < h; y += gap) p.rect(0, y, w, 3, roof ? C.roofLine : COLORS.floorLine);
  if (roof) {
    // 屋上の手すり
    p.rect(0, 0, 8, h, C.roofLine);
    p.rect(w - 8, 0, 8, h, C.roofLine);
    return;
  }
  const wallW = 10;
  p.rect(0, 0, wallW, h, COLORS.wall);
  p.rect(w - wallW, 0, wallW, h, COLORS.wall);
  const wgap = 220;
  const woff = (world.distance * 0.9) % wgap;
  for (let y = woff - wgap; y < h; y += wgap) {
    p.rect(0, y + 40, wallW, 90, COLORS.windowFrame);
    p.rect(2, y + 44, wallW - 4, 82, COLORS.window);
    p.rect(w - wallW, y + 140, wallW, 90, COLORS.windowFrame);
    p.rect(w - wallW + 2, y + 144, wallW - 4, 82, COLORS.window);
  }
}

/** 窓から飛び出した後：空を落ちていく。 */
function drawSky(p: Painter, world: GameWorld, time: number): void {
  p.rect(0, 0, world.width, world.height, C.sky);
  p.rect(0, world.height * 0.6, world.width, world.height * 0.4, C.skyDeep);
  for (let i = 0; i < 6; i++) {
    const y = ((i * 170 - time * 160) % (world.height + 120) + world.height + 120) % (world.height + 120) - 60;
    const x = (i * 97) % 300 + 30;
    p.circle(x, y, 22, C.cloud);
    p.circle(x + 22, y + 6, 18, C.cloud);
    p.circle(x - 20, y + 8, 16, C.cloud);
  }
}

/** 緊急会議：左右から会議室の壁がせり出す。 */
function drawMeeting(p: Painter, world: GameWorld): void {
  const ev = world.eventSystem.current;
  if (!ev) return;
  const half = world.character.size.w / 2;
  const leftEdge = MEETING_BOUNDS.min - half - 6;
  const rightEdge = MEETING_BOUNDS.max + half + 6;
  let k = 1;
  if (ev.phase === 'warn') k = 1 - ev.timer / ev.data.warnTime;
  else if (ev.timer < 0.6) k = ev.timer / 0.6;
  const lw = leftEdge * k;
  const rw = (world.width - rightEdge) * k;
  if (ev.phase === 'warn') {
    // 予告：これから壁が来る範囲を薄く示す
    p.rect(0, 0, leftEdge, world.height, 'rgba(51,65,85,0.18)');
    p.rect(rightEdge, 0, world.width - rightEdge, world.height, 'rgba(51,65,85,0.18)');
  }
  p.rect(0, 0, lw, world.height, C.meetingWall);
  p.rect(world.width - rw, 0, rw, world.height, C.meetingWall);
  for (let y = 40; y < world.height; y += 120) {
    p.roundRect(lw - 34, y, 26, 60, 4, C.meetingTable);
    p.roundRect(world.width - rw + 8, y + 50, 26, 60, 4, C.meetingTable);
  }
}

function drawSign(p: Painter, world: GameWorld): void {
  const s = world.sign!;
  // 中央の仕切りと、左右の看板
  p.rect(world.width / 2 - 4, s.y - 30, 8, 110, C.signPole);
  for (const [x, route] of [
    [world.width * 0.25, s.left],
    [world.width * 0.75, s.right],
  ] as [number, RouteType][]) {
    p.rect(x - 3, s.y, 6, 40, C.signPole);
    const color = route === 'safe' ? C.safe : route === 'danger' ? C.danger : C.reward;
    p.roundRect(x - 46, s.y - 34, 92, 40, 8, color);
    p.roundRect(x - 42, s.y - 30, 84, 32, 6, 'rgba(255,255,255,0.18)');
    drawRouteIcon(p, x, s.y - 14, route);
  }
}

function drawRouteIcon(p: Painter, x: number, y: number, route: RouteType): void {
  if (route === 'safe') {
    // 盾
    p.roundRect(x - 10, y - 11, 20, 16, 4, '#ffffff');
    p.circle(x, y + 4, 10, '#ffffff');
    p.rect(x - 2, y - 6, 4, 12, C.safe);
    p.rect(x - 6, y - 2, 12, 4, C.safe);
  } else if (route === 'danger') {
    // ！と稲妻
    p.roundRect(x - 3, y - 12, 6, 15, 2, '#ffffff');
    p.circle(x, y + 8, 3.5, '#ffffff');
    p.save();
    p.translate(x + 20, y);
    p.rotate(0.4);
    p.rect(-3, -10, 6, 20, '#fde68a');
    p.restore();
  } else {
    // コインの山
    for (const [dx, dy] of [
      [-12, 4],
      [0, -4],
      [12, 4],
    ]) {
      p.circle(x + dx, y + dy, 8, C.itemCoinEdge);
      p.circle(x + dx, y + dy, 6, C.itemCoin);
    }
  }
}

// ---------------------------------------------------------------- ゴール

function drawGoalTarget(p: Painter, world: GameWorld, time: number): void {
  const t = world.goal.target!;
  const left = t.x - t.w / 2;
  const top = t.y - t.h / 2;
  switch (world.goal.id) {
    case 'helicopter': {
      p.circle(t.x, t.y, t.w / 2, C.pad);
      p.circle(t.x, t.y, t.w / 2 - 6, '#4b5563');
      // H マーク
      p.rect(t.x - 18, t.y - 18, 8, 36, C.padMark);
      p.rect(t.x + 10, t.y - 18, 8, 36, C.padMark);
      p.rect(t.x - 10, t.y - 4, 20, 8, C.padMark);
      // ヘリ（パッドの少し上でホバリング）
      const hy = top - 46 + Math.sin(time * 4) * 3;
      p.roundRect(t.x - 30, hy - 14, 60, 30, 14, C.heli);
      p.roundRect(t.x - 18, hy - 10, 22, 16, 6, C.heliGlass);
      p.rect(t.x + 26, hy - 4, 36, 6, C.heli);
      const rot = (time * 30) % 2 < 1 ? 1 : -1;
      p.rect(t.x - 50 * rot, hy - 20, 100 * rot, 4, '#1f2937');
      // 滞在の進み具合
      if (world.goal.phase === 'finishing') {
        const k = Math.min(1, world.goal.progress / world.goal.stayRequired);
        p.roundRect(t.x - 40, t.y + t.h / 2 + 6, 80, 8, 4, 'rgba(0,0,0,0.3)');
        p.roundRect(t.x - 40, t.y + t.h / 2 + 6, 80 * k, 8, 4, C.padMark);
      }
      break;
    }
    case 'timecard': {
      p.roundRect(left, top, t.w, t.h, 8, C.terminal);
      p.roundRect(left + 10, top + 10, t.w - 20, 22, 4, C.terminalScreen);
      p.rect(left + 16, top + 42, t.w - 32, 6, '#0f172a');
      if (world.goal.phase === 'finishing') {
        // 打刻：カードが差し込まれる
        const k = 1 - world.goal.progress / 0.8;
        p.rect(t.x - 10, top + 42 - 24 * (1 - k), 20, 26, C.card);
      } else if (Math.floor(time * 3) % 2 === 0) {
        p.rect(t.x - 10, top - 20, 20, 26, C.card);
      }
      break;
    }
    case 'window': {
      p.rect(left - 8, top - 8, t.w + 16, t.h + 16, C.windowFrame);
      p.rect(left, top, t.w, t.h, C.sky);
      p.circle(left + t.w * 0.3, top + t.h * 0.4, 10, C.cloud);
      p.circle(left + t.w * 0.7, top + t.h * 0.6, 8, C.cloud);
      p.rect(t.x - 3, top, 6, t.h, C.windowFrame);
      break;
    }
    default:
      break;
  }
}

function drawBoss(p: Painter, world: GameWorld, time: number): void {
  const b = world.boss!;
  const { w, h } = PRESIDENT.size;
  const flash = b.hitFlash > 0;
  const top = b.y - h / 2;
  p.circle(b.x, b.y + h / 2, w * 0.45, C.shadow);
  // 大きな机
  p.roundRect(b.x - w / 2 - 10, b.y + 10, w + 20, 30, 6, COLORS.desk);
  // 体
  p.roundRect(b.x - w / 2 + 10, top + 34, w - 20, h - 40, 14, flash ? '#ffffff' : C.bossSuit);
  p.rect(b.x - 10, top + 34, 20, 28, C.bossShirt);
  p.rect(b.x - 5, top + 38, 10, 24, C.bossTie);
  // 頭
  p.circle(b.x, top + 22, 26, flash ? '#ffffff' : C.bossFace);
  p.roundRect(b.x - 26, top - 2, 52, 14, 6, C.bossHair);
  // 予告中は怒って赤くなる
  if (b.phase === 'warn' && Math.floor(time * 10) % 2 === 0) {
    p.circle(b.x - 10, top + 20, 4, '#dc2626');
    p.circle(b.x + 10, top + 20, 4, '#dc2626');
  }
}

// ---------------------------------------------------------------- 敵

function drawEnemy(p: Painter, world: GameWorld, e: Enemy, time: number): void {
  drawEnemyBody(p, world, e, time);
  if (e.stun > 0) {
    // 根回しで止まっている：頭の上で星が回る
    const top = e.y - e.data.size.h / 2;
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + (i * Math.PI * 2) / 3;
      p.circle(e.x + Math.cos(a) * 14, top - 6 + Math.sin(a) * 4, 3, '#facc15');
    }
  }
}

function drawEnemyBody(p: Painter, world: GameWorld, e: Enemy, time: number): void {
  const d = e.data;
  const { w, h } = d.size;
  const flash = e.hitFlash > 0;
  if (d.behavior === 'dasher' && e.warn > 0) {
    drawSideWarning(p, world, e.dashVx > 0, e.y, time);
    return;
  }
  const top = e.y - h / 2;
  switch (d.id) {
    case 'salesman': {
      p.circle(e.x, e.y + h / 2 - 2, w * 0.45, COLORS.shadow);
      p.roundRect(e.x - w / 2, top + 18, w, h - 18, 8, flash ? COLORS.flashHit : COLORS.salesSuit);
      p.rect(e.x - 5, top + 18, 10, 14, COLORS.shirt);
      p.rect(e.x - 2.5, top + 20, 5, 12, COLORS.salesTie);
      p.roundRect(e.x + w / 2 - 6, top + 30, 16, 14, 2, COLORS.bag);
      p.circle(e.x, top + 11, 12, flash ? COLORS.flashHit : COLORS.skin);
      p.rect(e.x - 12, top - 1, 24, 6, COLORS.hair);
      break;
    }
    case 'oniBoss': {
      p.circle(e.x, e.y + h / 2 - 2, w * 0.45, COLORS.shadow);
      p.roundRect(e.x - w / 2, top + 22, w, h - 22, 10, flash ? COLORS.flashHit : C.oniSuit);
      p.rect(e.x - 4, top + 22, 8, 18, COLORS.shirt);
      p.circle(e.x, top + 14, 15, flash ? COLORS.flashHit : C.oniFace);
      // 角
      p.save();
      p.translate(e.x - 10, top - 1);
      p.rotate(-0.4);
      p.rect(-3, -8, 6, 12, C.horn);
      p.restore();
      p.save();
      p.translate(e.x + 10, top - 1);
      p.rotate(0.4);
      p.rect(-3, -8, 6, 12, C.horn);
      p.restore();
      // 怒りマーク
      if (Math.floor(time * 4) % 2 === 0) p.rect(e.x + 16, top + 2, 8, 3, '#dc2626');
      break;
    }
    case 'phone': {
      p.save();
      p.translate(e.x, e.y);
      p.rotate(Math.sin(time * 30) * 0.25);
      p.roundRect(-w / 2, -h / 2, w, h, 6, flash ? COLORS.flashHit : C.phone);
      p.roundRect(-w / 2 + 6, -h / 2 + 5, w - 12, h - 10, 3, C.phoneScreen);
      p.restore();
      break;
    }
    case 'copier': {
      p.circle(e.x, e.y + h / 2 - 2, w * 0.45, COLORS.shadow);
      p.roundRect(e.x - w / 2, top, w, h, 6, flash ? COLORS.flashHit : C.copier);
      p.rect(e.x - w / 2 + 6, top + 6, w - 12, 10, C.copierDark);
      p.rect(e.x - 14, top + h - 8, 28, 10, COLORS.paper);
      p.circle(e.x + w / 2 - 10, top + 24, 4, e.timer < 0.3 ? '#ef4444' : C.copierLight);
      break;
    }
    case 'bucho': {
      // 部長：メガネ・グレーのスーツ・小脇に書類の束。投げる前は束を振り上げる
      p.circle(e.x, e.y + h / 2 - 2, w * 0.45, COLORS.shadow);
      p.roundRect(e.x - w / 2, top + 22, w, h - 22, 10, flash ? COLORS.flashHit : '#6b7280');
      p.rect(e.x - 4, top + 22, 8, 18, COLORS.shirt);
      p.rect(e.x - 2, top + 24, 4, 14, '#7c3aed');
      p.circle(e.x, top + 13, 14, flash ? COLORS.flashHit : COLORS.skin);
      p.rect(e.x - 14, top - 1, 28, 6, '#374151');
      p.rect(e.x - 11, top + 10, 9, 5, '#111827');
      p.rect(e.x + 2, top + 10, 9, 5, '#111827');
      const lift = e.windup > 0 ? Math.min(1, e.windup / Math.max(0.01, d.warnTime)) : 0;
      const bx = e.x + w / 2 - 4;
      const by = top + 34 - lift * 34;
      p.rect(bx - 2, by - 2, 22, 18, '#ffffff');
      p.rect(bx, by + 3, 18, 2, COLORS.paperLine);
      p.rect(bx, by + 8, 18, 2, COLORS.paperLine);
      if (lift > 0 && Math.floor(time * 12) % 2 === 0) p.rect(e.x - 3, top - 16, 6, 10, '#dc2626');
      break;
    }
    case 'lastTrainBoss': {
      // 終電を逃した上司：ぼさぼさの髪・ゆるんだネクタイ・涙。ふらふら揺れる
      const sway = Math.sin(time * 4 + e.age) * 3;
      p.circle(e.x, e.y + h / 2 - 2, w * 0.45, COLORS.shadow);
      p.roundRect(e.x - w / 2 + sway, top + 20, w, h - 20, 9, flash ? COLORS.flashHit : '#334155');
      p.rect(e.x - 4 + sway, top + 20, 8, 16, COLORS.shirt);
      p.save();
      p.translate(e.x + 2 + sway, top + 30);
      p.rotate(0.5);
      p.rect(-2, -8, 4, 14, COLORS.tie);
      p.restore();
      p.circle(e.x + sway, top + 12, 13, flash ? COLORS.flashHit : COLORS.skin);
      for (let i = -2; i <= 2; i++) p.rect(e.x + sway + i * 5 - 2, top - 4 + Math.abs(i) * 2, 4, 8, COLORS.hair);
      // 涙
      const tear = (time * 3 + e.age) % 1;
      p.circle(e.x - 6 + sway, top + 14 + tear * 10, 2, '#60a5fa');
      p.circle(e.x + 6 + sway, top + 14 + ((tear + 0.5) % 1) * 10, 2, '#60a5fa');
      // すがりつこうとする両手
      p.rect(e.x - w / 2 - 6 + sway, top + 26 + Math.sin(time * 8) * 3, 8, 6, COLORS.skin);
      p.rect(e.x + w / 2 - 2 + sway, top + 26 - Math.sin(time * 8) * 3, 8, 6, COLORS.skin);
      break;
    }
    default:
      p.rect(e.x - w / 2, top, w, h, COLORS.warn);
  }
}

// ---------------------------------------------------------------- 障害物

function drawObstacle(p: Painter, world: GameWorld, o: Obstacle, time: number): void {
  const d = o.data;
  if (d.behavior === 'crossSide' && o.warn > 0) {
    drawSideWarning(p, world, o.vx > 0, o.y, time);
    return;
  }
  switch (d.id) {
    case 'paperPileSmall':
      drawPaperPile(p, o, false);
      break;
    case 'paperPileLarge':
      drawPaperPile(p, o, true);
      break;
    case 'paperRain': {
      if (o.warn > 0) {
        p.circle(o.x, o.y + 10, 12 * (1 - o.warn), C.shadow);
        break;
      }
      p.save();
      p.translate(o.x, o.y);
      p.rotate(Math.sin(o.age * 8) * 0.3);
      p.rect(-d.size.w / 2, -d.size.h / 2, d.size.w, d.size.h, o.hitFlash > 0 ? COLORS.flashHit : COLORS.paper);
      p.rect(-d.size.w / 2 + 4, -3, d.size.w - 8, 2, COLORS.paperLine);
      p.restore();
      break;
    }
    case 'flyingDesk':
      drawDesk(p, o);
      break;
    case 'rollingChair': {
      p.save();
      p.translate(o.x, o.y);
      p.rotate(o.age * 7);
      p.circle(0, 0, d.size.w / 2, C.chair);
      p.roundRect(-14, -14, 28, 28, 8, C.chairSeat);
      for (let i = 0; i < 5; i++) {
        p.save();
        p.rotate((i * Math.PI * 2) / 5);
        p.rect(-2, d.size.w / 2 - 6, 4, 8, '#9ca3af');
        p.restore();
      }
      p.restore();
      break;
    }
    case 'coffeePool': {
      p.circle(o.x - o.vw * 0.22, o.y, d.size.h * 0.5, C.coffee);
      p.circle(o.x + o.vw * 0.22, o.y + 4, d.size.h * 0.45, C.coffee);
      p.roundRect(o.x - o.vw / 2 + 10, o.y - d.size.h / 2 + 8, o.vw - 20, d.size.h - 16, 20, C.coffee);
      p.circle(o.x - 18, o.y - 10, 6, C.coffeeShine);
      p.circle(o.x + 22, o.y + 6, 4, C.coffeeShine);
      break;
    }
    case 'electricLaser': {
      const left = o.x - o.vw / 2;
      const emitter = (x: number) => p.roundRect(x - 8, o.y - 12, 16, 24, 4, '#334155');
      emitter(left);
      emitter(left + o.vw);
      if (o.warn > 0) {
        // 予告：点滅する細い線
        if (Math.floor(time * 12) % 2 === 0) p.rect(left, o.y - 1.5, o.vw, 3, C.laserWarn);
      } else {
        const flicker = 0.7 + Math.sin(time * 40) * 0.3;
        p.rect(left, o.y - 6 * flicker, o.vw, 12 * flicker, C.laser);
        p.rect(left, o.y - 2, o.vw, 4, C.laserCore);
      }
      break;
    }
    case 'overtimeClock': {
      p.circle(o.x, o.y, d.auraRadius ?? 0, C.aura);
      p.circle(o.x, o.y, d.size.w / 2, o.hitFlash > 0 ? COLORS.flashHit : C.clockRim);
      p.circle(o.x, o.y, d.size.w / 2 - 5, C.clockFace);
      p.save();
      p.translate(o.x, o.y);
      p.rotate(time * 6);
      p.rect(-1.5, -12, 3, 12, '#111827');
      p.restore();
      p.save();
      p.translate(o.x, o.y);
      p.rotate(time * 0.8);
      p.rect(-2, -8, 4, 8, '#111827');
      p.restore();
      break;
    }
    default:
      p.rect(o.x - o.vw / 2, o.y - d.size.h / 2, o.vw, d.size.h, COLORS.warn);
  }
}

function drawPaperPile(p: Painter, o: Obstacle, large: boolean): void {
  const { w, h } = o.data.size;
  const left = o.x - w / 2;
  const top = o.y - h / 2;
  if (large) p.roundRect(left, top + h - 12, w, 12, 3, COLORS.paperPileLargeBase);
  const sheets = large ? 7 : 4;
  const sheetH = (h - (large ? 12 : 0)) / sheets;
  for (let i = 0; i < sheets; i++) {
    const jitter = ((i * 37) % 7) - 3;
    const color = o.hitFlash > 0 ? COLORS.flashHit : i % 2 === 0 ? COLORS.paper : COLORS.paperDark;
    p.rect(left + 3 + jitter, top + i * sheetH, w - 6, sheetH - 1, color);
    p.rect(left + 8 + jitter, top + i * sheetH + sheetH / 2 - 1, w - 20, 2, COLORS.paperLine);
  }
}

function drawDesk(p: Painter, o: Obstacle): void {
  const { w, h } = o.data.size;
  p.save();
  p.translate(o.x, o.y);
  p.rotate(Math.sin(o.age * 6) * 0.08);
  p.rect(-w / 2 + 6, -h / 2 + 10, 6, h - 10, COLORS.deskLeg);
  p.rect(w / 2 - 12, -h / 2 + 10, 6, h - 10, COLORS.deskLeg);
  p.roundRect(-w / 2, -h / 2, w, 14, 3, COLORS.deskTop);
  p.rect(-w / 2 + 14, -h / 2 + 14, w * 0.45, h - 18, COLORS.desk);
  p.restore();
}

/** 横から来るものの予告（画面端の「！」）。 */
function drawSideWarning(p: Painter, world: GameWorld, fromLeft: boolean, y: number, time: number): void {
  const x = fromLeft ? 24 : world.width - 24;
  const r = 15 * (1 + Math.sin(time * 20) * 0.12);
  p.circle(x, y, r, COLORS.warn);
  p.roundRect(x - 2.5, y - 9, 5, 12, 2, COLORS.warnText);
  p.circle(x, y + 7, 2.6, COLORS.warnText);
}

// ---------------------------------------------------------------- 敵の攻撃

function drawShot(p: Painter, world: GameWorld, s: Shot, time: number): void {
  switch (s.kind) {
    case 'paper':
      p.save();
      p.translate(s.x, s.y);
      p.rotate(s.age * 10);
      p.rect(-7, -7, 14, 14, '#fecaca');
      p.rect(-5, -1, 10, 2, '#ef4444');
      p.restore();
      return;
    case 'beam': {
      const top = s.y - s.h / 2;
      if (s.warn > 0) {
        // 予告：赤い帯が点滅
        if (Math.floor(time * 10) % 2 === 0) p.rect(s.x - s.w / 2, top, s.w, s.h, C.beamWarn);
        p.rect(s.x - 1, top, 2, s.h, C.beam);
      } else {
        p.rect(s.x - s.w / 2, top, s.w, s.h, C.beam);
        p.rect(s.x - s.w / 4, top, s.w / 2, s.h, C.beamCore);
      }
      return;
    }
    case 'rain':
      if (s.warn > 0) {
        // 予告：落ちてくる位置に影と矢印
        p.rect(s.x - s.w / 2, 110, s.w, 6, COLORS.warn);
        p.circle(s.x, world.playerY + 20, 14 * (1 - s.warn), C.shadow);
        return;
      }
      p.save();
      p.translate(s.x, s.y);
      p.rotate(Math.sin(s.age * 10) * 0.4);
      p.rect(-s.w / 2, -s.h / 2, s.w, s.h, COLORS.paper);
      p.rect(-s.w / 2 + 4, -2, s.w - 8, 2, COLORS.paperLine);
      p.restore();
      return;
    case 'desk':
      if (s.warn > 0) {
        if (Math.floor(time * 10) % 2 === 0) p.rect(s.x - s.w / 2, s.y, s.w, world.height - s.y, 'rgba(155,100,51,0.25)');
        p.rect(s.x - 2, s.y, 4, world.height - s.y, COLORS.desk);
        return;
      }
      p.rect(s.x - s.w / 2 + 6, s.y - s.h / 2 + 10, 6, s.h - 10, COLORS.deskLeg);
      p.rect(s.x + s.w / 2 - 12, s.y - s.h / 2 + 10, 6, s.h - 10, COLORS.deskLeg);
      p.roundRect(s.x - s.w / 2, s.y - s.h / 2, s.w, 14, 3, COLORS.deskTop);
      return;
    case 'bundle':
      // 部長の書類の束：くるくる回る紙の束
      p.save();
      p.translate(s.x, s.y);
      p.rotate(s.age * 6);
      p.rect(-s.w / 2 - 1, -s.h / 2 - 1, s.w + 2, s.h + 2, '#9ca3af');
      p.rect(-s.w / 2, -s.h / 2, s.w, s.h, COLORS.paper);
      p.rect(-s.w / 2 + 3, -4, s.w - 6, 2, COLORS.paperLine);
      p.rect(-s.w / 2 + 3, 1, s.w - 6, 2, COLORS.paperLine);
      p.restore();
      return;
    case 'bird':
      if (s.warn > 0) {
        drawSideWarning(p, world, s.vx > 0, s.y, time);
        return;
      }
      p.circle(s.x, s.y, 10, '#374151');
      p.rect(s.x - 16, s.y - 3 + Math.sin(time * 30) * 4, 32, 4, '#374151');
      return;
  }
}

// ---------------------------------------------------------------- アイテム

function drawItem(p: Painter, it: Item, time: number): void {
  const bob = Math.sin(it.age * 5) * 2;
  const x = it.x;
  const y = it.y + bob;
  const d = it.data;
  if (d.effect !== 'chimeBonus') p.circle(x, y, 18, C.itemGlow);
  switch (d.effect) {
    case 'heal':
      p.roundRect(x - 9, y - 8, 18, 18, 3, C.itemCup);
      p.rect(x - 7, y - 6, 14, 5, C.itemCoffee);
      p.roundRect(x + 8, y - 4, 6, 9, 3, C.itemCup);
      break;
    case 'overtimeDown':
      p.roundRect(x - 10, y - 12, 20, 24, 3, '#ffffff');
      p.rect(x - 6, y - 7, 12, 2, '#9ca3af');
      p.rect(x - 6, y - 2, 12, 2, '#9ca3af');
      p.circle(x + 5, y + 6, 5, C.itemPermit);
      break;
    case 'abilityRecharge':
      p.roundRect(x - 13, y - 8, 26, 16, 3, C.itemTicket);
      p.circle(x - 13, y, 3, C.itemGlow);
      p.circle(x + 13, y, 3, C.itemGlow);
      p.rect(x - 6, y - 1, 12, 2, '#ffffff');
      break;
    case 'coin':
      p.circle(x, y, 11, C.itemCoinEdge);
      p.circle(x, y, 8.5, C.itemCoin);
      p.rect(x - 1.5, y - 5, 3, 10, C.itemCoinEdge);
      break;
    case 'power':
      p.roundRect(x - 10, y - 12, 20, 24, 3, C.itemPower);
      p.rect(x - 2, y - 8, 4, 12, '#ffffff');
      p.circle(x, y + 7, 2.5, '#ffffff');
      break;
    case 'shield':
      p.roundRect(x - 10, y - 12, 20, 24, 4, C.itemShield);
      p.roundRect(x - 6, y - 8, 12, 8, 2, '#ffffff');
      p.rect(x - 6, y + 3, 12, 2, '#ffffff');
      break;
    case 'parachute':
      p.circle(x, y - 4, 15, C.parachute);
      p.rect(x - 15, y - 4, 30, 10, C.itemGlow);
      p.rect(x - 1, y - 4, 2, 16, '#374151');
      p.roundRect(x - 5, y + 10, 10, 8, 2, '#374151');
      break;
    case 'chimeBonus': {
      const r = d.size.w / 2 + Math.sin(time * 8) * 3;
      p.circle(x, y, r, C.chime);
      p.circle(x, y, r - 6, 'rgba(255,255,255,0.25)');
      p.circle(x, y - 4, 10, C.chimeRing);
      p.rect(x - 12, y + 4, 24, 4, C.chimeRing);
      break;
    }
  }
}

// ---------------------------------------------------------------- プレイヤー

function drawPlayer(p: Painter, world: GameWorld, time: number, escaping: boolean, look: PlayerLook): void {
  const h = world.health;
  const x = world.player.x;
  const y = world.playerY;
  const { w: sw, h: sh } = world.character.size;
  const effect = world.ability.data.effect;
  if (world.ability.isActive) {
    if (effect === 'magnet') p.circle(x, y, 60 + Math.sin(time * 10) * 4, 'rgba(250,204,21,0.18)');
    else if (effect === 'dash') {
      for (let i = 1; i <= 3; i++) p.roundRect(x - sw / 2 - world.player.vx * 0.02 * i, y - sh / 2 + 18, sw, sh - 18, 8, `rgba(255,255,255,${0.25 / i})`);
    } else p.circle(x, y, 34 + Math.sin(time * 10) * 3, C.abilityAura);
  }
  if (world.powerLeft > 0) p.circle(x, y - 10, 26, C.powerGlow);
  // 被弾後の無敵中は点滅（0.1秒ごと）。特殊能力の無敵は点滅しない
  if (h.invincibleTime > 0 && Math.floor(time * 10) % 2 === 0) return;
  const top = y - sh / 2;
  if (escaping && world.goal.hasParachute) {
    p.circle(x, top - 30, 30, C.parachute);
    p.rect(x - 30, top - 30, 60, 30, C.sky);
    p.rect(x - 22, top - 30, 2, 30, '#374151');
    p.rect(x + 20, top - 30, 2, 30, '#374151');
  } else {
    p.circle(x, y + sh / 2 - 2, sw * 0.45, COLORS.shadow);
  }
  drawCharacterBody(p, x, top, sw, sh, look, Math.sin(time * 18) * 3);
  // 取引先からの電話中：頭の上で電話が鳴っている（動きが遅い）
  if (world.eventSystem.isActive('clientCall')) {
    p.save();
    p.translate(x + 16, top - 10);
    p.rotate(Math.sin(time * 40) * 0.3);
    p.roundRect(-9, -6, 18, 12, 3, C.phone);
    p.roundRect(-6, -3, 12, 6, 2, C.phoneScreen);
    p.restore();
  }
  // 終電上司に捕まっている：足元にすがりつく腕と、焦りの汗
  if (world.grabLeft > 0) {
    p.rect(x - sw / 2 - 6, y + sh / 2 - 12, sw + 12, 8, COLORS.skin);
    p.rect(x - sw / 2 - 8, y + sh / 2 - 14, 10, 12, '#334155');
    p.rect(x + sw / 2 - 2, y + sh / 2 - 14, 10, 12, '#334155');
    if (Math.floor(time * 8) % 2 === 0) p.circle(x + sw / 2 + 4, top + 6, 3, '#60a5fa');
  }
  // 持っているパラシュート
  if (!escaping && world.goal.hasParachute) p.roundRect(x - 8, top + 30, 16, 16, 4, C.parachute);
  // シールド社員証
  if (h.shield) {
    const r = 26;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time * 2;
      p.circle(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.5, C.shieldRing);
    }
  }
  if (world.ability.isActive && (effect === 'invincible' || effect === 'stun')) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - time * 3;
      p.circle(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 3, C.abilityRing);
    }
  }
}

/** キャラクターの体（スキンの色と、キャラクターごとの特徴）。 */
function drawCharacterBody(p: Painter, x: number, top: number, sw: number, sh: number, look: PlayerLook, swing: number): void {
  p.roundRect(x - sw / 2, top + 18, sw, sh - 18, 8, look.suit);
  p.rect(x - 5, top + 18, 10, 16, look.shirt);
  p.rect(x - 2.5, top + 20, 5, 14, look.tie);
  p.roundRect(x - sw / 2 - 5, top + 22 + swing, 8, 20, 4, look.suit);
  p.roundRect(x + sw / 2 - 3, top + 22 - swing, 8, 20, 4, look.suit);
  p.circle(x, top + 11, 12, COLORS.skin);
  switch (look.characterId) {
    case 'clerk':
      // まとめ髪と眼鏡
      p.roundRect(x - 13, top - 3, 26, 10, 5, look.hair);
      p.circle(x, top - 5, 6, look.hair);
      p.rect(x - 9, top + 9, 7, 4, look.accent);
      p.rect(x + 2, top + 9, 7, 4, look.accent);
      p.rect(x - 2, top + 10, 4, 1.5, look.accent);
      break;
    case 'manager':
      // 薄くなった頭と口ひげ
      p.rect(x - 12, top + 2, 4, 8, look.hair);
      p.rect(x + 8, top + 2, 4, 8, look.hair);
      p.roundRect(x - 6, top + 15, 12, 3, 1.5, look.hair);
      break;
    case 'legend':
      // オールバックとサングラス
      p.roundRect(x - 13, top - 3, 26, 10, 5, look.hair);
      p.roundRect(x - 10, top + 8, 20, 5, 2, look.accent);
      break;
    default:
      p.roundRect(x - 12, top - 2, 24, 9, 4, look.hair);
  }
}

function drawWind(p: Painter, world: GameWorld, time: number): void {
  const g = world.goal;
  const dir = g.windDir;
  const warn = g.windWarn > 0;
  if (warn && Math.floor(time * 8) % 2 === 1) return;
  const color = warn ? 'rgba(255,255,255,0.6)' : C.wind;
  for (let i = 0; i < 6; i++) {
    const y = 120 + i * ((world.height - 200) / 6);
    const base = warn ? world.width / 2 : ((time * 300 * dir + i * 70) % world.width + world.width) % world.width;
    const d = warn ? (world.goal.windTimer >= 0 ? 1 : 1) : 1;
    const len = 40 * d;
    p.rect(base - len / 2, y, len, 3, color);
    // 矢じり
    const tip = dir >= 0 ? base + len / 2 : base - len / 2;
    p.save();
    p.translate(tip, y + 1.5);
    p.rotate(dir >= 0 ? 0.6 : Math.PI - 0.6);
    p.rect(-10, -1.5, 10, 3, color);
    p.restore();
    p.save();
    p.translate(tip, y + 1.5);
    p.rotate(dir >= 0 ? -0.6 : Math.PI + 0.6);
    p.rect(-10, -1.5, 10, 3, color);
    p.restore();
  }
}

function drawPaper(p: Painter, x: number, y: number, age: number, power: boolean): void {
  p.save();
  p.translate(x, y);
  p.rotate(age * 14);
  if (power) p.circle(0, 0, 11, C.powerGlow);
  p.rect(-6, -8, 12, 16, COLORS.paper);
  p.rect(-4, -4, 8, 1.5, COLORS.paperLine);
  p.rect(-4, 0, 8, 1.5, COLORS.paperLine);
  p.restore();
}

// ------------------------------------------------------------------ 見本（チュートリアル・図鑑用）

/** プレイ中と同じ絵を1つだけ描くときの対象。 */
export interface PreviewTarget {
  kind: 'enemy' | 'obstacle' | 'item';
  id: string;
}

/** 見本の大きさ（ワールド座標）。 */
export function previewSize(t: PreviewTarget): { w: number; h: number } {
  if (t.kind === 'enemy') {
    const s = ENEMIES[t.id]?.size ?? { w: 40, h: 40 };
    // 部長は小脇の書類、終電上司は横に伸ばした手の分だけ広く
    return { w: s.w + 24, h: s.h + 20 };
  }
  if (t.kind === 'obstacle') {
    const d = OBSTACLES[t.id];
    if (!d) return { w: 40, h: 40 };
    if (d.id === 'electricLaser') return { w: PREVIEW_LASER_W + 20, h: 30 };
    if (d.auraRadius) return { w: d.auraRadius * 1.2, h: d.auraRadius * 1.2 };
    return { w: d.size.w + 8, h: d.size.h + 8 };
  }
  const s = ITEMS[t.id]?.size ?? { w: 30, h: 30 };
  return { w: s.w + 16, h: s.h + 16 };
}

const PREVIEW_LASER_W = 110;
/** 見本を描くときに使う、最小限の世界（見本の絵が参照するものだけ）。 */
const PREVIEW_WORLD = { width: 360, height: 640, playerY: 560 } as unknown as GameWorld;

/** 見本を (0,0)〜previewSize の範囲に描く。time で動きのある部分（回転・点滅）が変わる。 */
export function drawPreview(p: Painter, t: PreviewTarget, time: number): void {
  const { w, h } = previewSize(t);
  const cx = w / 2;
  const cy = h / 2;
  if (t.kind === 'enemy') {
    const d = ENEMIES[t.id];
    if (!d) return;
    const e = createEnemy();
    initEnemy(e, d, cx, cy + 4);
    e.warn = 0;
    e.age = time;
    e.phase = 'stay';
    drawEnemyBody(p, PREVIEW_WORLD, e, time);
  } else if (t.kind === 'obstacle') {
    const d = OBSTACLES[t.id];
    if (!d) return;
    const o = createObstacle();
    initObstacle(o, d, cx, cy, 0, d.id === 'electricLaser' ? PREVIEW_LASER_W : undefined);
    o.warn = 0;
    o.age = time;
    drawObstacle(p, PREVIEW_WORLD, o, time);
  } else {
    const d = ITEMS[t.id];
    if (!d) return;
    const it = createItem();
    initItem(it, d, cx, cy);
    it.age = time;
    drawItem(p, it, time);
  }
}

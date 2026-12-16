import { FIXED_DT } from '../src/game/config';
import { enemyIsSolid } from '../src/game/enemies';
import type { InputFrame } from '../src/game/types';
import type { GameWorld } from '../src/game/world';

/**
 * テスト用の回避ボット。画面上の危険物（敵・障害物・敵の攻撃・予告中のもの）がプレイヤーの列に
 * いつ・どこに来るかを予測し、当たらない位置へ動きながら撃ち続ける。ゴール目標やパラシュートへも向かう。
 * このボットが多数のシード・全ゴールでクリアできれば、「回避不能な配置がない」「全ゴールがクリア可能」の目安になる。
 * （人の操作より反応は速いが、予告のない攻撃には対応できないので、予告の有無も間接的に確かめている）
 */
interface Threat {
  x: number;
  half: number;
  t: number;
}

const HORIZON = 2.0;

export function botInput(w: GameWorld): InputFrame {
  const py = w.playerY;
  const ph = w.character.hitbox.h / 2;
  const pw = w.character.hitbox.w / 2;
  const threats: Threat[] = [];
  /** 撃って倒したい敵（真下に入ると撃てる）。 */
  const targets: { x: number; t: number }[] = [];

  const addFalling = (x: number, y: number, halfW: number, halfH: number, vy: number, vx: number, delay: number) => {
    const dy = py - ph - (y + halfH);
    let t: number;
    if (Math.abs(y - py) < halfH + ph) t = 0;
    else if (dy > 0 && vy > 1) t = dy / vy;
    else return;
    t += delay;
    if (t > HORIZON) return;
    const move = Math.max(0, t - delay);
    // 横に動くものは、重なっている間に動く分も広めに見る
    const sweep = (Math.abs(vx) * (halfH * 2 + ph * 2)) / Math.max(vy, 60) / 2;
    threats.push({ x: x + vx * move, half: halfW + sweep, t });
  };

  for (const e of w.enemies.items) {
    if (!e.alive || e.phase === 'leave') continue;
    const d = e.data;
    if (d.behavior === 'dasher') {
      const vx = e.warn > 0 ? e.dashVx : e.vx;
      addFalling(e.x, e.y, d.hitbox.w / 2 + 6, d.hitbox.h / 2, w.scrollSpeed > 70 ? w.scrollSpeed : 70, vx, e.warn);
      continue;
    }
    if (!enemyIsSolid(e)) continue;
    const vy = e.vy > 1 ? e.vy : 0;
    if (vy > 1) {
      const tt = (py - e.y) / vy;
      if (tt > 0.9 && tt < 4) targets.push({ x: e.x, t: tt });
    }
    addFalling(e.x, e.y, d.hitbox.w / 2 + (d.behavior === 'blocker' ? 14 : 4), d.hitbox.h / 2, vy, 0, 0);
  }
  for (const o of w.obstacles.items) {
    if (!o.alive || !o.data.damaging) continue;
    const vy = Math.max(w.scrollSpeed, 70) + o.data.extraFallSpeed;
    if (o.vx !== 0) addFalling(o.x, o.y, o.hw / 2 + 4, o.hh / 2, vy, o.vx, o.warn);
    else addFalling(o.x, o.y, o.hw / 2 + 4, o.hh / 2, vy, 0, 0);
  }
  for (const s of w.shots.items) {
    if (!s.alive) continue;
    if (s.kind === 'beam') {
      if (s.warn < 1.3) threats.push({ x: s.x, half: s.w / 2 + 6, t: s.warn });
      continue;
    }
    addFalling(s.x, s.y, s.w / 2 + (s.kind === 'desk' ? 16 : 6), s.h / 2, s.vy, s.vx, s.warn);
  }

  // 向かいたい場所：ゴール目標・パラシュート・社長の真下・回復
  let attract: number | null = null;
  let attractWeight = 0.002;
  const g = w.goal;
  if (g.target && (g.phase === 'arrived' || g.phase === 'finishing' || g.phase === 'target')) {
    attract = g.target.x;
    attractWeight = g.phase === 'target' ? 0.004 : 0.03;
  }
  if (g.id === 'window' && !g.hasParachute) {
    const para = w.items.items.find((i) => i.alive && i.data.effect === 'parachute' && i.y < py + 20);
    if (para) {
      attract = para.x;
      attractWeight = 0.03;
    }
  }
  if (w.boss && w.boss.alive && w.boss.canBeHit) {
    attract = w.boss.x;
    attractWeight = 0.004;
  }

  let bestX = w.player.x;
  let bestCost = Infinity;
  for (let x = w.player.minX; x <= w.player.maxX; x += 4) {
    let cost = attract !== null ? Math.abs(x - attract) * attractWeight : Math.abs(x - w.player.x) * 0.002;
    for (const th of threats) {
      if (Math.abs(th.x - x) < th.half + pw + 8) cost += 1.5 / (th.t + 0.12);
    }
    // 壁際に追い詰められないように
    if (x < w.player.minX + 24 || x > w.player.maxX - 24) cost += 0.08;
    for (const tg of targets) {
      if (Math.abs(tg.x - x) < 10) cost -= 0.15;
    }
    for (const o of w.obstacles.items) {
      if (o.alive && o.data.effect === 'slip' && Math.abs(o.x - x) < o.hw / 2 && Math.abs(o.y - py) < o.hh) cost += 0.05;
    }
    if (cost < bestCost) {
      bestCost = cost;
      bestX = x;
    }
  }
  // 避けきれないときは特殊能力（有給休暇）
  const ability = bestCost > 4 && w.ability.isReady;
  // 目標位置をそのまま bestX に合わせる（指で直接その位置までドラッグするのと同じ）
  return { moveDx: bestX - w.player.target, holdLeft: false, holdRight: false, fire: true, ability };
}

/** ボットで最後まで遊ぶ。 */
export function playWithBot(w: GameWorld, maxSeconds = 200): void {
  const steps = Math.round(maxSeconds / FIXED_DT);
  for (let i = 0; i < steps && !w.fsm.isEnded; i++) w.step(FIXED_DT, botInput(w));
}

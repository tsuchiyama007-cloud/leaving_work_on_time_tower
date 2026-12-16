import { CHARACTERS, DEFAULT_CHARACTER_ID } from '../data/characters';
import { ENEMIES } from '../data/enemies';
import { CLIENT_CALL_SPEED, COWORKER_FAKE_DELAY, EVENTS, MEETING_BOUNDS } from '../data/events';
import { ITEMS } from '../data/items';
import { OBSTACLES } from '../data/obstacles';
import type { GoalId } from '../data/types';
import {
  PLAYER_OFFSET_FROM_BOTTOM,
  SCROLL_SPEED,
  SIDE_MARGIN,
  WORLD_HEIGHT_MAX,
  WORLD_HEIGHT_MIN,
  WORLD_WIDTH,
} from '../game/config';
import { planPaths, type PlanSegment, type StagePlan } from './types';

/**
 * 生成したステージの妥当性検証（StageValidator。GAME_SPEC 9.3）。
 * 端末の画面の高さで到着のタイミングが変わるため、いちばん低い画面と高い画面の両方で調べる
 * （結果が端末によって変わらないので、同じシードなら同じステージになる）。
 */

/** 1プレイの所要時間の許容範囲（秒）。SPEC_NOTES.md 参照。 */
export const DURATION_RANGE = { min: 75, max: 135 };
/** ゴール目標が現れてからクリアまでの目安（秒）。 */
export const GOAL_EXTRA_TIME: Record<GoalId, number> = { helicopter: 8, timecard: 7, president: 24, window: 10 };

const SLOT = 0.08;
const CELL = 4;
/** 検証で使う移動速度（最高速度の何割で動ける前提にするか）。余裕を持たせる。 */
const SPEED_FACTOR = 0.45;
/** 壊せる危険物が短時間に集中しすぎない上限（1.2 秒あたり）。 */
const MAX_BREAKABLE_PER_WINDOW = 4;
const BREAKABLE_WINDOW = 1.2;
/** 同じ危険物が続きすぎない上限（2.5 秒あたり）。書類の雨は除く。 */
const MAX_SAME_PER_WINDOW = 3;
const SAME_WINDOW = 2.5;

export interface ValidationIssue {
  rule: string;
  message: string;
}

interface Threat {
  /** プレイヤーの列に重なる時間の中心（秒）。 */
  t: number;
  /** 重なっている時間の半分（秒）。 */
  half: number;
  xMin: number;
  xMax: number;
  breakable: boolean;
  id: string;
}

export function validatePlan(plan: StagePlan): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const paths = planPaths(plan);
  paths.forEach((segments, i) => {
    const label = `ルート${i === 0 ? '左' : '右'}（${segments.find((s) => s.name === 'route')?.route ?? '-'}）`;
    for (const worldH of [WORLD_HEIGHT_MIN, WORLD_HEIGHT_MAX]) {
      for (const issue of validatePath(segments, worldH, plan.seedData.goalId)) {
        issues.push({ rule: issue.rule, message: `${label} 高さ${worldH}: ${issue.message}` });
      }
    }
  });
  return dedupe(issues);
}

function validatePath(segments: PlanSegment[], worldH: number, goal: GoalId): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const character = CHARACTERS[DEFAULT_CHARACTER_ID];
  const playerY = worldH - PLAYER_OFFSET_FROM_BOTTOM;
  const halfW = character.hitbox.w / 2;
  const playerH = character.hitbox.h;

  // 1本道として、距離を通しにする
  const threats: Threat[] = [];
  const meetings: { from: number; to: number }[] = [];
  let offset = 0;
  let hasRecovery = false;
  let oniTimes: number[] = [];
  const copierTimes: number[] = [];
  const buchoTimes: number[] = [];
  const eventTimes: number[] = [];
  const slowWindows: { from: number; to: number }[] = [];

  for (const seg of segments) {
    for (const e of seg.entries) {
      const spawnT = (offset + e.at) / SCROLL_SPEED;
      if (e.kind === 'event') {
        eventTimes.push(spawnT);
        if (e.id === 'coworker') {
          // 裏切りのときは鬼上司が来る（偽装協力なら少し遅れて）。結果に関係なく、来るものとして調べる
          oniTimes.push(spawnT + EVENTS.coworker.warnTime + COWORKER_FAKE_DELAY);
        }
        if (e.id === 'clientCall') {
          const ev = EVENTS.clientCall;
          slowWindows.push({ from: spawnT + ev.warnTime, to: spawnT + ev.warnTime + ev.duration });
        }
        if (e.id === 'meeting') {
          const ev = EVENTS.meeting;
          // 会議の壁が届くまでの時間（予告）から、終わるまで
          meetings.push({ from: spawnT + ev.warnTime, to: spawnT + ev.warnTime + ev.duration });
        }
        continue;
      }
      if (e.kind === 'item') {
        const it = ITEMS[e.id];
        if (seg.name !== 'final' && (it.effect === 'heal' || it.effect === 'shield')) hasRecovery = true;
        continue;
      }
      if (e.kind === 'enemy') {
        const d = ENEMIES[e.id];
        if (d.behavior === 'chaser') {
          oniTimes.push(spawnT);
          continue; // 動きが複雑なので経路の確認には使わない（時間の重なりだけ確認）
        }
        if (d.behavior === 'thrower') {
          buchoTimes.push(spawnT);
          continue; // 鬼上司と同じく、時間の重なりだけ確認
        }
        if (d.behavior === 'turret') copierTimes.push(spawnT);
        if ('from' in e) {
          const t = sideThreat(spawnT, e.from, d.sideSpeed, d.warnTime, d.hitbox.w, d.hitbox.h, playerY, playerH, 40);
          if (t) threats.push({ ...t, breakable: true, id: e.id });
          continue;
        }
        const v = SCROLL_SPEED + d.extraFallSpeed;
        const y0 = -d.size.h / 2 - 8;
        const t = spawnT + (playerY - y0) / v;
        // 進路をふさぐ敵は横にも動くので、少し広めに見る
        const reach = d.behavior === 'blocker' ? 24 : d.behavior === 'grabber' ? 40 : 0;
        threats.push({
          t,
          half: (d.hitbox.h + playerH) / 2 / v,
          xMin: e.x - d.hitbox.w / 2 - reach,
          xMax: e.x + d.hitbox.w / 2 + reach,
          breakable: true,
          id: e.id,
        });
        continue;
      }
      const d = OBSTACLES[e.id];
      if (!d.damaging) continue;
      if ('from' in e) {
        const t = sideThreat(spawnT, e.from, d.sideSpeed, d.warnTime, d.hitbox.w, d.hitbox.h, playerY, playerH, 40);
        if (t) threats.push({ ...t, breakable: d.destructible, id: e.id });
        continue;
      }
      const w = d.behavior === 'laser' && 'w' in e && e.w ? e.w : d.hitbox.w;
      if (d.behavior === 'laser' && WORLD_WIDTH - w < 100) {
        issues.push({ rule: 'laser-gap', message: `レーザーの隙間が狭すぎる（幅 ${w}）` });
      }
      const v = SCROLL_SPEED + d.extraFallSpeed;
      const y0 = -d.size.h / 2 - 8;
      const t = spawnT + (playerY - y0) / v;
      threats.push({
        t,
        half: (d.hitbox.h + playerH) / 2 / v,
        xMin: e.x - w / 2,
        xMax: e.x + w / 2,
        breakable: d.destructible,
        id: e.id,
      });
    }
    offset += seg.length;
  }

  // 規則1・2：壊せない危険物だけで、通れる経路が途切れないか（反応時間込み）
  const minX = SIDE_MARGIN + character.size.w / 2;
  const maxX = WORLD_WIDTH - SIDE_MARGIN - character.size.w / 2;
  const cells = Math.floor((maxX - minX) / CELL) + 1;
  const totalT = offset / SCROLL_SPEED + 12;
  const slots = Math.ceil(totalT / SLOT);
  // blocked[s * cells + c]：時間 s・位置 c にいるとぶつかる
  const blocked = new Uint8Array(slots * cells);
  for (const th of threats) {
    if (th.breakable) continue;
    markBlocked(blocked, slots, cells, th, minX, halfW + 4);
  }
  for (const m of meetings) {
    const s0 = Math.max(0, Math.floor(m.from / SLOT));
    const s1 = Math.min(slots - 1, Math.ceil(m.to / SLOT));
    for (let s = s0; s <= s1; s++) {
      for (let c = 0; c < cells; c++) {
        const x = minX + c * CELL;
        if (x < MEETING_BOUNDS.min || x > MEETING_BOUNDS.max) blocked[s * cells + c] = 1;
      }
    }
  }
  // 1つ前の時間に居られた場所から、移動できる範囲（step マス）だけ広げて、ぶつからない所を残す
  const step = Math.max(1, Math.floor((character.moveSpeed * SPEED_FACTOR * SLOT) / CELL));
  // 取引先からの電話の間は遅くなる
  const slowStep = Math.max(1, Math.floor((character.moveSpeed * SPEED_FACTOR * CLIENT_CALL_SPEED * SLOT) / CELL));
  const isSlow = (t: number) => slowWindows.some((w) => t >= w.from && t <= w.to);
  let reach = new Uint8Array(cells).fill(1);
  let next = new Uint8Array(cells);
  const prefix = new Int32Array(cells + 1);
  for (let s = 0; s < slots; s++) {
    for (let c = 0; c < cells; c++) prefix[c + 1] = prefix[c] + reach[c];
    let any = false;
    const row = s * cells;
    const st = slowWindows.length > 0 && isSlow(s * SLOT) ? slowStep : step;
    for (let c = 0; c < cells; c++) {
      const lo = c - st < 0 ? 0 : c - st;
      const hi = c + st >= cells ? cells - 1 : c + st;
      const ok = blocked[row + c] === 0 && prefix[hi + 1] - prefix[lo] > 0;
      next[c] = ok ? 1 : 0;
      if (ok) any = true;
    }
    if (!any) {
      issues.push({ rule: 'no-path', message: `${(s * SLOT).toFixed(1)}秒付近で通れる経路がない` });
      break;
    }
    const tmp = reach;
    reach = next;
    next = tmp;
  }

  // 規則：壊せる危険物が短時間に集中しすぎない
  const breakTimes = threats.filter((t) => t.breakable).map((t) => t.t).sort((a, b) => a - b);
  for (let i = 0; i + MAX_BREAKABLE_PER_WINDOW < breakTimes.length; i++) {
    if (breakTimes[i + MAX_BREAKABLE_PER_WINDOW] - breakTimes[i] < BREAKABLE_WINDOW) {
      issues.push({ rule: 'too-dense', message: `${breakTimes[i].toFixed(1)}秒付近に壊せる危険物が集中している` });
      break;
    }
  }

  // 規則3：同じ危険物が過度に連続しない
  const byId = new Map<string, number[]>();
  for (const th of threats) {
    if (th.id === 'paperRain') continue;
    const list = byId.get(th.id) ?? [];
    list.push(th.t);
    byId.set(th.id, list);
  }
  for (const [id, times] of byId) {
    times.sort((a, b) => a - b);
    for (let i = 0; i + MAX_SAME_PER_WINDOW < times.length; i++) {
      if (times[i + MAX_SAME_PER_WINDOW] - times[i] < SAME_WINDOW) {
        issues.push({ rule: 'repetition', message: `${id} が ${times[i].toFixed(1)}秒付近で続きすぎている` });
        break;
      }
    }
  }

  // 規則：鬼上司は同時に1人まで、コピー機は同時に2台まで
  oniTimes = oniTimes.sort((a, b) => a - b);
  for (let i = 1; i < oniTimes.length; i++) {
    if (oniTimes[i] - oniTimes[i - 1] < 11) issues.push({ rule: 'oni-overlap', message: '鬼上司が同時に2人出る' });
  }
  copierTimes.sort((a, b) => a - b);
  for (let i = 2; i < copierTimes.length; i++) {
    if (copierTimes[i] - copierTimes[i - 2] < 6.5) issues.push({ rule: 'copier-overlap', message: 'コピー機が同時に3台以上出る' });
  }
  // 鬼上司とコピー機（どちらも弾を撃つ）が重ならない
  for (const o of oniTimes) {
    if (copierTimes.some((c) => c > o - 5 && c < o + 9)) {
      issues.push({ rule: 'shooter-overlap', message: '鬼上司とコピー機が同時に出る' });
      break;
    }
  }

  // 部長（書類の束を投げる）は、鬼上司・コピー機・ほかの部長と重ならない
  buchoTimes.sort((a, b) => a - b);
  for (let i = 0; i < buchoTimes.length; i++) {
    const b = buchoTimes[i];
    if (i > 0 && b - buchoTimes[i - 1] < 11) issues.push({ rule: 'bucho-overlap', message: '部長が同時に2人出る' });
    if (oniTimes.some((o) => o > b - 9 && o < b + 10) || copierTimes.some((c) => c > b - 5 && c < b + 10)) {
      issues.push({ rule: 'shooter-overlap', message: '部長と、ほかの撃ってくる敵が同時に出る' });
    }
  }

  // 規則：イベントは重ならない
  eventTimes.sort((a, b) => a - b);
  for (let i = 1; i < eventTimes.length; i++) {
    if (eventTimes[i] - eventTimes[i - 1] < 10) issues.push({ rule: 'event-overlap', message: 'イベントが近すぎる' });
  }

  // 規則4：回復・防御手段が完全になくならない
  if (!hasRecovery) issues.push({ rule: 'no-recovery', message: '回復コーヒー・シールド社員証が1つもない' });

  // 規則5：所要時間が目標範囲に収まる
  const time = offset / SCROLL_SPEED + (worldH - PLAYER_OFFSET_FROM_BOTTOM) / SCROLL_SPEED + GOAL_EXTRA_TIME[goal];
  if (time < DURATION_RANGE.min || time > DURATION_RANGE.max) {
    issues.push({ rule: 'duration', message: `所要時間 ${time.toFixed(0)}秒が範囲外` });
  }
  return issues;
}

/** 横から来るものが、プレイヤーの列を通るときの位置と時間。画面外に出ていたら null。 */
function sideThreat(
  spawnT: number,
  from: 'left' | 'right',
  speed: number,
  warn: number,
  w: number,
  h: number,
  playerY: number,
  playerH: number,
  y0: number,
): Omit<Threat, 'breakable' | 'id'> | null {
  const t = spawnT + (playerY - y0) / SCROLL_SPEED;
  const half = (h + playerH) / 2 / SCROLL_SPEED;
  const x0 = from === 'left' ? -w / 2 - 4 : WORLD_WIDTH + w / 2 + 4;
  const vx = from === 'left' ? speed : -speed;
  const xAt = (tt: number) => x0 + vx * Math.max(0, tt - spawnT - warn);
  const a = xAt(t - half);
  const b = xAt(t + half);
  const xMin = Math.min(a, b) - w / 2;
  const xMax = Math.max(a, b) + w / 2;
  if (xMax < 0 || xMin > WORLD_WIDTH) return null;
  return { t, half, xMin, xMax };
}

function markBlocked(blocked: Uint8Array, slots: number, cells: number, th: Threat, minX: number, pad: number): void {
  const s0 = Math.max(0, Math.floor((th.t - th.half) / SLOT));
  const s1 = Math.min(slots - 1, Math.ceil((th.t + th.half) / SLOT));
  const c0 = Math.max(0, Math.floor((th.xMin - pad - minX) / CELL));
  const c1 = Math.min(cells - 1, Math.ceil((th.xMax + pad - minX) / CELL));
  for (let s = s0; s <= s1; s++) blocked.fill(1, s * cells + c0, s * cells + c1 + 1);
}

function dedupe(issues: ValidationIssue[]): ValidationIssue[] {
  const seen = new Set<string>();
  return issues.filter((i) => {
    const k = `${i.rule}|${i.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

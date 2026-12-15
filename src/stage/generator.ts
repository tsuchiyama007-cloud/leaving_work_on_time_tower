import { EVENTS } from '../data/events';
import { ITEMS } from '../data/items';
import { ROUTES } from '../data/routes';
import { FALLBACK_SECTION_IDS, SECTIONS, sectionById } from '../data/sections';
import type { EventId, RouteType, SectionPhase, StageSectionData, TemplateEntry } from '../data/types';
import { WORLD_WIDTH } from '../game/config';
import { Rng } from '../game/rng';
import type { PlanEntry, PlanSegment, StagePlan, StageSeedData } from './types';
import { validatePlan, type ValidationIssue } from './validator';

/**
 * シードに基づくステージ生成（StageGenerator。GAME_SPEC 9章）。
 * 単にランダムな座標に置くのではなく、必ず通れるように作ったテンプレートを選んでつなぎ、
 * つないだ結果を StageValidator で検証する。失敗したら別の派生シードで作り直し、
 * それでも駄目なら安全な既定パターンに切り替える。
 */

/** 各区間の基準の長さ（距離。110 ≒ 1秒）。GAME_SPEC 9.1 の目安に合わせる。 */
export const SEGMENT_LENGTH = { intro: 1700, midA: 2300, route: 2300, late: 2300 } as const;
/** 区間の先頭・末尾の空き。 */
const LEAD = 160;
const TAIL = 100;
/** 作り直す回数の上限。 */
export const MAX_ATTEMPTS = 8;

export interface GenerateResult {
  plan: StagePlan;
  /** 最後に失敗した検証の内容（フォールバックしたときの確認用）。 */
  lastIssues: ValidationIssue[];
}

export function generateStage(seedData: StageSeedData): StagePlan {
  return generateStageDetailed(seedData).plan;
}

/** validate はテスト用に差し替えられる（検証失敗時のフォールバックを確かめるため）。 */
export function generateStageDetailed(
  seedData: StageSeedData,
  validate: (plan: StagePlan) => ValidationIssue[] = validatePlan,
): GenerateResult {
  let lastIssues: ValidationIssue[] = [];
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = new Rng(deriveSeed(seedData.seed, attempt));
    const plan = buildPlan(rng, seedData, attempt + 1);
    lastIssues = validate(plan);
    if (lastIssues.length === 0) return { plan, lastIssues };
  }
  return { plan: fallbackPlan(seedData, MAX_ATTEMPTS), lastIssues };
}

/**
 * 指定した試行回数目のステージだけを作る（検証の繰り返しをしない）。
 * サーバーでの記録検証用：クライアントが申告した試行回数のステージを1回で作り、それが検証に通るかを確かめる。
 */
export function buildPlanForAttempt(seedData: StageSeedData, attempts: number): StagePlan {
  const a = Math.max(1, Math.min(MAX_ATTEMPTS, Math.floor(attempts)));
  return buildPlan(new Rng(deriveSeed(seedData.seed, a - 1)), seedData, a);
}

/** シードと試行回数から、作り直し用のシードを作る。 */
export function deriveSeed(seed: number, attempt: number): number {
  let h = (seed ^ Math.imul(attempt + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

interface FillOptions {
  name: PlanSegment['name'];
  length: number;
  phases: SectionPhase[];
  maxDifficulty: number;
  minDifficulty?: number;
  density: number;
  items: number;
  coinBias: number;
  event?: EventId;
  /** 最初のアイテムを回復か防御にする（回復手段の枯渇を防ぐ）。 */
  ensureRecovery?: boolean;
  route?: RouteType;
}

function buildPlan(rng: Rng, seedData: StageSeedData, attempts: number): StagePlan {
  // 社内イベントは低〜中頻度：1〜2回。中盤A・終盤のどちらか（または両方）に入れる
  const eventIds = shuffle(rng, Object.keys(EVENTS) as EventId[]);
  const eventCount = rng.next() < 0.4 ? 1 : 2;
  const slots: ('midA' | 'late')[] = eventCount === 2 ? ['midA', 'late'] : [rng.next() < 0.5 ? 'midA' : 'late'];
  const eventFor = (slot: 'midA' | 'late') => {
    const i = slots.indexOf(slot);
    return i >= 0 ? eventIds[i] : undefined;
  };

  const intro = fillSegment(rng, {
    name: 'intro',
    length: SEGMENT_LENGTH.intro,
    phases: ['intro'],
    maxDifficulty: 1,
    density: 1,
    items: 1,
    coinBias: 1,
  });
  const midA = fillSegment(rng, {
    name: 'midA',
    length: SEGMENT_LENGTH.midA,
    phases: ['mid'],
    maxDifficulty: 2,
    density: 1,
    items: 2,
    coinBias: 1,
    event: eventFor('midA'),
    ensureRecovery: true,
  });

  const [left, right] = shuffle(rng, ['safe', 'danger', 'reward'] as RouteType[]);
  const routeSeg = (type: RouteType) => {
    const r = ROUTES[type];
    return fillSegment(rng, {
      name: 'route',
      route: type,
      length: Math.round(SEGMENT_LENGTH.route * r.lengthScale),
      phases: type === 'safe' ? ['mid'] : ['mid', 'late'],
      maxDifficulty: r.maxDifficulty,
      minDifficulty: type === 'danger' ? 2 : 1,
      density: r.density,
      items: r.items,
      coinBias: r.coinBias,
    });
  };
  const branch: [PlanSegment, PlanSegment] = [routeSeg(left), routeSeg(right)];

  const late = fillSegment(rng, {
    name: 'late',
    length: SEGMENT_LENGTH.late,
    phases: ['late', 'mid'],
    minDifficulty: 2,
    maxDifficulty: 3,
    density: 1.1,
    items: 2,
    coinBias: 1,
    event: eventFor('late'),
  });

  return {
    seedData,
    before: [intro, midA],
    branch,
    after: [late],
    final: finalSegment(rng, seedData),
    usedFallback: false,
    attempts,
  };
}

function finalSegment(rng: Rng | null, seedData: StageSeedData): PlanSegment {
  const t = SECTIONS.find((s) => s.phase === 'final' && s.goal === seedData.goalId);
  if (!t) throw new Error(`final section not found: ${seedData.goalId}`);
  const mirror = rng ? rng.next() < 0.5 : false;
  return {
    name: 'final',
    length: t.length + LEAD + TAIL,
    entries: t.entries.map((e) => placeEntry(e, LEAD, mirror)),
    sections: [t.id + (mirror ? '(反転)' : '')],
  };
}

function fillSegment(rng: Rng, o: FillOptions): PlanSegment {
  const pool = SECTIONS.filter(
    (s) => o.phases.includes(s.phase) && s.difficulty <= o.maxDifficulty && s.difficulty >= (o.minDifficulty ?? 1),
  );
  const entries: PlanEntry[] = [];
  const sections: string[] = [];
  const gaps: { from: number; to: number }[] = [];
  const used = new Map<string, number>();
  let cursor = LEAD;
  let lastId = '';
  // イベントは区間の前半〜中ほどに入れる
  const eventTemplate = o.event ? SECTIONS.find((s) => s.event === o.event) : undefined;
  let eventPlaced = !eventTemplate;
  const eventAfter = eventTemplate ? rng.int(0, 2) : 0;
  let placedCount = 0;

  while (cursor < o.length - TAIL) {
    let t: StageSectionData | undefined;
    if (!eventPlaced && placedCount >= eventAfter && eventTemplate) {
      t = eventTemplate;
      if (cursor + t.length > o.length - TAIL) {
        // 入りきらないときは、これまでの区間を少し詰めずに末尾へ伸ばして入れる
        o = { ...o, length: cursor + t.length + TAIL };
      }
      eventPlaced = true;
      entries.push({ at: cursor, kind: 'event', id: eventTemplate.event! });
    } else {
      const room = o.length - TAIL - cursor;
      const candidates = pool.filter((s) => s.length <= room && s.id !== lastId && (used.get(s.id) ?? 0) < 2);
      if (candidates.length === 0) break;
      t = weightedPick(rng, candidates, (s) => s.weight);
    }
    const mirror = rng.next() < 0.5;
    for (const e of t.entries) entries.push(placeEntry(e, cursor, mirror));
    sections.push(t.id + (mirror ? '(反転)' : ''));
    used.set(t.id, (used.get(t.id) ?? 0) + 1);
    lastId = t.id;
    placedCount++;
    cursor += t.length;
    const gap = Math.round(rng.range(110, 190) / o.density);
    gaps.push({ from: cursor, to: Math.min(o.length - TAIL, cursor + gap) });
    cursor += gap;
  }

  // アイテムは、テンプレートの間の空き（隙間）に置く
  const usableGaps = gaps.filter((g) => g.to - g.from >= 40);
  for (let i = 0; i < o.items && usableGaps.length > 0; i++) {
    const g = usableGaps[i % usableGaps.length];
    const at = Math.round((g.from + g.to) / 2) + Math.floor(i / usableGaps.length) * 30;
    const x = rng.pick([70, 125, 180, 235, 290]);
    let id: string;
    if (i === 0 && o.ensureRecovery) id = rng.next() < 0.65 ? 'coffee' : 'shieldCard';
    else id = randomItemId(rng, o.coinBias);
    entries.push({ at, kind: 'item', id, x });
  }

  entries.sort((a, b) => a.at - b.at);
  return { name: o.name, length: o.length, entries, sections, route: o.route };
}

function randomItemId(rng: Rng, coinBias: number): string {
  const list = Object.values(ITEMS).filter((i) => i.weight > 0);
  return weightedPick(rng, list, (i) => (i.effect === 'coin' ? i.weight * coinBias : i.weight)).id;
}

function placeEntry(e: TemplateEntry, offset: number, mirror: boolean): TemplateEntry {
  const at = e.at + offset;
  if ('from' in e) {
    const from = mirror ? (e.from === 'left' ? 'right' : 'left') : e.from;
    return { ...e, at, from } as TemplateEntry;
  }
  return { ...e, at, x: mirror ? WORLD_WIDTH - e.x : e.x } as TemplateEntry;
}

function weightedPick<T>(rng: Rng, items: readonly T[], weight: (t: T) => number): T {
  let total = 0;
  for (const it of items) total += weight(it);
  let r = rng.next() * total;
  for (const it of items) {
    r -= weight(it);
    if (r < 0) return it;
  }
  return items[items.length - 1];
}

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 安全な既定パターン（生成に失敗したときの代替）。乱数を使わず、難度1の部品だけで組む。
 * イベントなし、分岐は「安全ルート／報酬ルート」。
 */
export function fallbackPlan(seedData: StageSeedData, attempts: number): StagePlan {
  const seg = (name: PlanSegment['name'], ids: string[], length: number, items: PlanEntry[], route?: RouteType): PlanSegment => {
    const entries: PlanEntry[] = [];
    let cursor = LEAD;
    for (const id of ids) {
      const t = sectionById(id);
      for (const e of t.entries) entries.push(placeEntry(e, cursor, false));
      cursor += t.length + 240;
    }
    entries.push(...items);
    entries.sort((a, b) => a.at - b.at);
    return { name, length: Math.max(length, cursor + TAIL), entries, sections: ids, route };
  };
  const coin = (at: number, x: number): PlanEntry => ({ at, kind: 'item', id: 'coin', x });
  return {
    seedData,
    before: [
      seg('intro', FALLBACK_SECTION_IDS.intro, SEGMENT_LENGTH.intro, [coin(700, 180)]),
      seg('midA', FALLBACK_SECTION_IDS.mid, SEGMENT_LENGTH.midA, [{ at: 600, kind: 'item', id: 'coffee', x: 180 }]),
    ],
    branch: [
      seg('route', FALLBACK_SECTION_IDS.mid, Math.round(SEGMENT_LENGTH.route * ROUTES.safe.lengthScale), [], 'safe'),
      seg('route', FALLBACK_SECTION_IDS.mid, SEGMENT_LENGTH.route, [coin(500, 180), coin(530, 180), coin(560, 180), coin(1100, 90)], 'reward'),
    ],
    after: [seg('late', FALLBACK_SECTION_IDS.late, SEGMENT_LENGTH.late, [{ at: 900, kind: 'item', id: 'shieldCard', x: 180 }])],
    final: finalSegment(null, seedData),
    usedFallback: true,
    attempts,
  };
}

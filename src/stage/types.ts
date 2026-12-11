import type { EventId, GoalId, RouteType, TemplateEntry } from '../data/types';

/**
 * 生成バージョン。生成ロジックやセクションデータを変えて配置が変わるときは上げる。
 * （同じシード・同じ生成バージョンなら同じステージになる。GAME_SPEC 9.2）
 */
export const GENERATOR_VERSION = 'gen-2.1';

/** 1プレイのステージを決める入力（GAME_SPEC 17.4）。保存・ランキング送信にもこの形を使う。 */
export interface StageSeedData {
  seed: number;
  generatorVersion: string;
  goalId: GoalId;
  mode: 'normal' | 'daily';
}

export type EventEntry = { at: number; kind: 'event'; id: EventId };
/** 区間内に配置済みの出現予定。at は区間の先頭からの距離。 */
export type PlanEntry = TemplateEntry | EventEntry;

export type SegmentName = 'intro' | 'midA' | 'route' | 'late' | 'final';

export interface PlanSegment {
  name: SegmentName;
  length: number;
  entries: PlanEntry[];
  /** 使ったテンプレート（確認・デバッグ用）。 */
  sections: string[];
  route?: RouteType;
}

/** 生成されたステージの全体。分岐は左右2つの候補を持ち、通ったほうを使う。 */
export interface StagePlan {
  seedData: StageSeedData;
  before: PlanSegment[];
  /** 分岐：options[0] が左、options[1] が右。 */
  branch: [PlanSegment, PlanSegment];
  after: PlanSegment[];
  final: PlanSegment;
  /** 生成検証に失敗して安全な既定パターンを使ったか。 */
  usedFallback: boolean;
  /** 生成を試した回数。 */
  attempts: number;
}

/** 分岐ごとの1本道（検証・所要時間の計算に使う）。 */
export function planPaths(plan: StagePlan): PlanSegment[][] {
  return plan.branch.map((route) => [...plan.before, route, ...plan.after, plan.final]);
}

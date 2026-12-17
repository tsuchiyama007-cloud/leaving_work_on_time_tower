import { REACTION_TIMING, REACTIONS, type ReactionDef, type ReactionLine } from '../data/reactions';
import type { GameEvent } from '../game/types';

/**
 * リアクション演出の進行（ReactionDirector）。表示や音の出し方には依存しない。
 * - ゲームの出来事から、出す演出を1つ選ぶ（同時に複数は重ねない）
 * - 演出ごとのクールタイムと、演出どうしの間隔（REACTION_TIMING.globalGap。優先度 1 だけ）で、続けて出すぎないようにする
 * - 優先度の高い演出（社長の登場・撃破など）は、表示中の演出に割り込める
 * - 抽選には表示用の乱数を使う（ゲームのシードとは別。同じステージでも毎回変わる）
 */
export interface ActiveReaction {
  /** 演出ごとに変わる番号（表示側のアニメーションのやり直しに使う）。 */
  key: number;
  def: ReactionDef;
  text: string;
  image: string | null;
  /** 表示時間（秒）。 */
  duration: number;
  /** 経過時間（秒）。 */
  age: number;
}

export interface ReactionContext {
  /** 画面に鬼上司がいるか。 */
  oniOnScreen: boolean;
}

export class ReactionDirector {
  current: ActiveReaction | null = null;
  /** ゲームを止めている残り時間（秒）。 */
  freezeLeft = 0;
  /** このプレイで見たレア演出（図鑑の登録用）。 */
  readonly seenRare = new Set<string>();
  /** 表示した演出の数（確認用）。 */
  shown = 0;
  private readonly cooldowns = new Map<string, number>();
  private gap = 0;
  private nextKey = 1;
  private readonly byEvent = new Map<string, ReactionDef[]>();

  constructor(
    defs: readonly ReactionDef[] = REACTIONS,
    private readonly random: () => number = Math.random,
    private readonly timing = REACTION_TIMING,
  ) {
    for (const d of defs) {
      const list = this.byEvent.get(d.on) ?? [];
      list.push(d);
      this.byEvent.set(d.on, list);
    }
    // レア演出を先に抽選する（当たればそちらを出す）。そのあとは優先度の高い順
    for (const list of this.byEvent.values()) list.sort((a, b) => Number(!!b.rareId) - Number(!!a.rareId) || b.priority - a.priority);
  }

  /** 1ステップ分の出来事を見て、新しく始まった演出を返す（なければ null）。 */
  handle(events: readonly GameEvent[], ctx: ReactionContext): ActiveReaction | null {
    let started: ActiveReaction | null = null;
    for (const ev of events) {
      const defs = this.byEvent.get(ev.type);
      if (!defs) continue;
      for (const def of defs) {
        if (def.ids && (ev.id === undefined || !def.ids.includes(ev.id))) continue;
        if (def.when === 'oniOnScreen' && !ctx.oniOnScreen) continue;
        if (!this.canStart(def)) continue;
        if (this.random() >= def.chance) continue;
        started = this.start(def);
        break;
      }
    }
    return started;
  }

  /** 表示中の演出・クールタイムを進める（ゲームが止まっている間も進める）。 */
  update(dt: number): void {
    for (const [id, left] of this.cooldowns) {
      if (left - dt <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, left - dt);
    }
    this.freezeLeft = Math.max(0, this.freezeLeft - dt);
    const cur = this.current;
    if (cur) {
      cur.age += dt;
      if (cur.age >= cur.duration) {
        this.current = null;
        this.gap = this.timing.globalGap;
      }
    } else {
      this.gap = Math.max(0, this.gap - dt);
    }
  }

  private canStart(def: ReactionDef): boolean {
    const cur = this.current;
    if (def.priority === 3) return !cur || cur.def.priority < 3 || cur.def.id !== def.id;
    if (this.cooldowns.has(def.id)) return false;
    if (cur) return def.priority > cur.def.priority;
    // 優先度 2 以上（撃破など大事な場面）は、演出どうしの間隔を待たない
    return this.gap <= 0 || def.priority >= 2;
  }

  private start(def: ReactionDef): ActiveReaction {
    const line = pickLine(def.lines, this.random);
    const images = def.images ?? (def.image ? [def.image] : []);
    const image = images.length > 0 ? images[Math.min(images.length - 1, Math.floor(this.random() * images.length))] : null;
    if (def.rareId) this.seenRare.add(def.rareId);
    if (line.rareId) this.seenRare.add(line.rareId);
    if (def.cooldown > 0) this.cooldowns.set(def.id, def.cooldown);
    this.freezeLeft = Math.max(this.freezeLeft, def.pause);
    this.shown++;
    this.current = {
      key: this.nextKey++,
      def,
      text: line.text,
      image,
      duration: reactionDuration(def.duration, line.text, this.timing),
      age: 0,
    };
    return this.current;
  }
}

/** 演出の長さ：中央に出す時間か、セリフを読み終えられる時間の長いほう（上限あり）。 */
export function reactionDuration(popTime: number, text: string, timing = REACTION_TIMING): number {
  const read = timing.readBase + [...text].length * timing.readPerChar;
  return Math.max(0.2, Math.min(timing.maxDuration, Math.max(popTime, read)) * timing.durationScale);
}

function pickLine(lines: readonly ReactionLine[], random: () => number): ReactionLine {
  if (lines.length === 0) return { text: '' };
  const total = lines.reduce((a, l) => a + (l.weight ?? 1), 0);
  let r = random() * total;
  for (const l of lines) {
    r -= l.weight ?? 1;
    if (r < 0) return l;
  }
  return lines[lines.length - 1];
}

import { EVENTS } from '../data/events';
import type { EventData, EventId } from '../data/types';

/**
 * 社内イベントの進行（GAME_SPEC 7.3）。予告（warn）→ 効果中（active）→ 終了。
 * 出てくる敵・障害物はステージのテンプレートに入っていて、ここでは効果（移動範囲・クールダウン停止など）だけを管理する。
 */
export interface ActiveEvent {
  data: EventData;
  phase: 'warn' | 'active';
  timer: number;
}

export class EventSystem {
  current: ActiveEvent | null = null;
  /** 起きたイベント（記録用）。 */
  readonly history: EventId[] = [];

  /** 開始（予告から）。別のイベント中なら前のものを終わらせてから。 */
  start(id: EventId): ActiveEvent {
    this.current = { data: EVENTS[id], phase: 'warn', timer: EVENTS[id].warnTime };
    this.history.push(id);
    return this.current;
  }

  /** 進める。効果が始まったら 'begin'、終わったら 'end'。 */
  update(dt: number): 'begin' | 'end' | null {
    const ev = this.current;
    if (!ev) return null;
    ev.timer -= dt;
    if (ev.timer > 0) return null;
    if (ev.phase === 'warn') {
      ev.phase = 'active';
      ev.timer = ev.data.duration;
      return 'begin';
    }
    return 'end';
  }

  /** 'end' を受け取った後に呼ぶ。 */
  finish(): EventId | null {
    const id = this.current?.data.id ?? null;
    this.current = null;
    return id;
  }

  isActive(id: EventId): boolean {
    return this.current?.data.id === id && this.current.phase === 'active';
  }
}

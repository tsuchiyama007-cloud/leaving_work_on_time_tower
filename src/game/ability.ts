import { ABILITIES } from '../data/abilities';
import type { AbilityData, AbilityId } from '../data/types';

/**
 * 特殊能力（PlayerAbility）。クールダウン制（GAME_SPEC 6.2）。
 * 能力の種類を増やすときは、この共通の形（発動・効果中・クールダウン）のまま effect を足す。
 * 効果そのもの（無敵など）は GameWorld が isActive を見て反映する。
 */
export class PlayerAbility {
  readonly data: AbilityData;
  /** 効果の残り時間。 */
  activeLeft = 0;
  /** クールダウンの残り時間。 */
  cooldownLeft = 0;
  /** クールダウンが止まっている（イベント「有給却下」）。 */
  paused = false;
  /** 使った回数（記録用）。 */
  uses = 0;

  constructor(id: AbilityId) {
    this.data = ABILITIES[id];
  }

  get isActive(): boolean {
    return this.activeLeft > 0;
  }

  get isReady(): boolean {
    return this.cooldownLeft <= 0 && !this.isActive;
  }

  /** 発動したら true。 */
  activate(): boolean {
    if (!this.isReady) return false;
    this.activeLeft = this.data.duration;
    this.cooldownLeft = this.data.cooldown;
    this.uses++;
    return true;
  }

  /** 有給チケット：クールダウンを即時回復。 */
  recharge(): void {
    this.cooldownLeft = 0;
  }

  update(dt: number): void {
    this.activeLeft = Math.max(0, this.activeLeft - dt);
    if (!this.paused) this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
  }
}

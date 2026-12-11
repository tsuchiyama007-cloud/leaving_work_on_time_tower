/**
 * 残業ゲージ（OvertimeGauge。GAME_SPEC 8章）。
 * - 0〜100。時間経過で少しずつ増え、残業時計の範囲内や一部の敵との接触で追加で増える。
 * - 定時退社許可証で減る。
 * - 100 になると「強制残業モード」（出現密度が少し上がる）。一定時間で終わり、ゲージは一定値まで戻る。
 * - 強制残業だけでゲームオーバーにはならない。全員同じ増加ルール。
 */
export const OVERTIME = {
  max: 100,
  /** 時間経過での増加（毎秒）。 */
  perSecond: 0.8,
  /** 残業時計の範囲内での増加（毎秒）。 */
  auraPerSecond: 14,
  /** ダメージを受けたときの増加。 */
  onDamage: 5,
  /** 強制残業モードの長さ（秒）。 */
  forcedDuration: 10,
  /** 強制残業が終わったときのゲージの値。 */
  afterForced: 40,
  /** 強制残業中に許可証でここまで下がったら、強制残業を早めに終える。 */
  endForcedBelow: 70,
} as const;

export class OvertimeGauge {
  value = 0;
  forced = false;
  forcedLeft = 0;
  /** 強制残業になった回数。 */
  forcedCount = 0;

  /** 強制残業が始まったら 'start'、終わったら 'end'。 */
  update(dt: number, auraFactor: number): 'start' | 'end' | null {
    if (this.forced) {
      this.forcedLeft -= dt;
      if (this.forcedLeft <= 0) return this.endForced();
      return null;
    }
    this.value = Math.min(OVERTIME.max, this.value + (OVERTIME.perSecond + OVERTIME.auraPerSecond * auraFactor) * dt);
    return this.checkStart();
  }

  add(amount: number): 'start' | null {
    if (this.forced) return null;
    this.value = Math.min(OVERTIME.max, this.value + amount);
    return this.checkStart();
  }

  /** 許可証などで減らす。強制残業が終わったら 'end'。 */
  reduce(amount: number): 'end' | null {
    this.value = Math.max(0, this.value - amount);
    if (this.forced && this.value < OVERTIME.endForcedBelow) return this.endForced();
    return null;
  }

  private checkStart(): 'start' | null {
    if (this.value >= OVERTIME.max) {
      this.forced = true;
      this.forcedLeft = OVERTIME.forcedDuration;
      this.forcedCount++;
      return 'start';
    }
    return null;
  }

  private endForced(): 'end' {
    this.forced = false;
    this.forcedLeft = 0;
    this.value = Math.min(this.value, OVERTIME.afterForced);
    return 'end';
  }
}

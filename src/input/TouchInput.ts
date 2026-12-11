import type { InputFrame } from '../game/types';

/** 攻撃ボタンの当たり範囲（画面座標・px）。見た目より少し大きくして押しやすくする。 */
export interface CircleZone {
  cx: number;
  cy: number;
  r: number;
}

interface Pointer {
  role: 'move' | 'fire' | 'ability';
  lastX: number;
}

/**
 * タッチ・マウス・キーボードの入力を、ゲームの InputFrame に変換する。
 * - 攻撃ボタンの範囲で押した指：押している間だけ攻撃
 * - 特殊能力ボタンの範囲で押した指：押した瞬間に発動
 * - それ以外の場所で押した指：左右ドラッグで移動（ドラッグした量だけ動く）
 * 複数の指を同時に扱える（移動しながら攻撃）。表示や端末の種類には依存しない。
 */
export class TouchInput {
  /** 画面 1px あたりのワールド単位。 */
  worldPerPixel = 1;
  /** 左右操作感度（設定で変えられるようにする。GAME_SPEC 4.2）。 */
  sensitivity = 1.25;
  attackZone: CircleZone = { cx: -999, cy: -999, r: 0 };
  abilityZone: CircleZone = { cx: -999, cy: -999, r: 0 };
  /** 攻撃ボタンの押下表示を切り替えるための通知。 */
  onFireChange: ((firing: boolean) => void) | null = null;

  private readonly pointers = new Map<number, Pointer>();
  private pendingDx = 0;
  private keyLeft = false;
  private keyRight = false;
  private keyFire = false;
  private pendingAbility = false;
  private lastFiring = false;
  private readonly frame: InputFrame = { moveDx: 0, holdLeft: false, holdRight: false, fire: false, ability: false };

  down(id: number, x: number, y: number): void {
    // 攻撃ボタンと特殊能力ボタンが近いときは、より近いほうを押したことにする
    const da = dist2(x, y, this.attackZone);
    const db = dist2(x, y, this.abilityZone);
    const inAttack = da <= this.attackZone.r ** 2;
    const inAbility = db <= this.abilityZone.r ** 2;
    let role: Pointer['role'] = 'move';
    if (inAttack && inAbility) role = da / this.attackZone.r ** 2 <= db / this.abilityZone.r ** 2 ? 'fire' : 'ability';
    else if (inAttack) role = 'fire';
    else if (inAbility) role = 'ability';
    if (role === 'ability') this.pendingAbility = true;
    this.pointers.set(id, { role, lastX: x });
    this.notifyFire();
  }

  move(id: number, x: number): void {
    const p = this.pointers.get(id);
    if (!p) return;
    if (p.role === 'move') this.pendingDx += (x - p.lastX) * this.worldPerPixel * this.sensitivity;
    p.lastX = x;
  }

  up(id: number): void {
    this.pointers.delete(id);
    this.notifyFire();
  }

  /** すべての指を離したことにする（アプリ中断・一時停止のとき）。 */
  reset(): void {
    this.pointers.clear();
    this.pendingDx = 0;
    this.keyLeft = this.keyRight = this.keyFire = false;
    this.pendingAbility = false;
    this.notifyFire();
  }

  key(code: 'left' | 'right' | 'fire' | 'ability', pressed: boolean): void {
    if (code === 'ability') {
      if (pressed) this.pendingAbility = true;
      return;
    }
    if (code === 'left') this.keyLeft = pressed;
    else if (code === 'right') this.keyRight = pressed;
    else this.keyFire = pressed;
    this.notifyFire();
  }

  get firing(): boolean {
    if (this.keyFire) return true;
    for (const p of this.pointers.values()) if (p.role === 'fire') return true;
    return false;
  }

  /** 1ステップ分の入力を取り出す。ドラッグ量は取り出したら 0 に戻る。 */
  consume(): InputFrame {
    const f = this.frame;
    f.moveDx = this.pendingDx;
    f.holdLeft = this.keyLeft;
    f.holdRight = this.keyRight;
    f.fire = this.firing;
    f.ability = this.pendingAbility;
    this.pendingDx = 0;
    this.pendingAbility = false;
    return f;
  }

  private notifyFire(): void {
    const firing = this.firing;
    if (firing !== this.lastFiring) {
      this.lastFiring = firing;
      this.onFireChange?.(firing);
    }
  }
}

function dist2(x: number, y: number, z: CircleZone): number {
  return (x - z.cx) ** 2 + (y - z.cy) ** 2;
}

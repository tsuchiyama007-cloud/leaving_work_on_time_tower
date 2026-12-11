/** ワールド全体の定数。数値はプレイテストで調整する（GAME_SPEC 20章）。 */

/** ワールドの横幅（論理単位）。画面幅に合わせて拡大縮小して描く。 */
export const WORLD_WIDTH = 360;
/** ワールドの高さの範囲。端末の縦横比から決め、この範囲に収める。 */
export const WORLD_HEIGHT_MIN = 560;
export const WORLD_HEIGHT_MAX = 800;

/** プレイヤーが画面左右端から保つ余白（プレイヤーの中心が動ける範囲を決める）。 */
export const SIDE_MARGIN = 14;
/** プレイヤーの位置（画面下端からの距離）。下に操作ボタンを置くため少し上げる。 */
export const PLAYER_OFFSET_FROM_BOTTOM = 170;

/** 背景・敵・障害物が下へ流れる速さ（単位/秒）。 */
export const SCROLL_SPEED = 110;

/** イントロ（「出社！」表示）の長さ。2秒以内に操作可能にする（GAME_SPEC 3章）。 */
export const READY_DURATION = 1.2;

/** 固定時間ステップ（秒）。同じ入力なら同じ結果になるよう、毎回この幅で進める。 */
export const FIXED_DT = 1 / 60;

/** 画面外に出たものを片付ける余白。 */
export const DESPAWN_MARGIN = 80;

export function worldHeightFor(viewWidth: number, viewHeight: number): number {
  if (viewWidth <= 0 || viewHeight <= 0) return 640;
  const h = (WORLD_WIDTH * viewHeight) / viewWidth;
  return Math.min(WORLD_HEIGHT_MAX, Math.max(WORLD_HEIGHT_MIN, h));
}

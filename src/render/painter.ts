/**
 * 描画の窓口。ゲームの絵はこのインターフェースだけを使って描く。
 * スマホ（Skia）とブラウザ（HTML Canvas）で実装を差し替える。
 * 座標はワールド座標（横幅 360）。拡大縮小は各実装が行う。
 * 仮の図形で描いているので、画像に差し替えるときは drawImage を追加して draw.ts の各関数を書き換える。
 */
export interface Painter {
  rect(x: number, y: number, w: number, h: number, color: string): void;
  roundRect(x: number, y: number, w: number, h: number, r: number, color: string): void;
  circle(cx: number, cy: number, r: number, color: string): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  /** ラジアン。 */
  rotate(rad: number): void;
}

import { useImperativeHandle, useMemo, useRef, type Ref } from 'react';
import type { GameViewHandle } from './GameView';
import type { Painter } from './painter';

interface Props {
  width: number;
  height: number;
  scale: number;
  ref?: Ref<GameViewHandle>;
}

/**
 * ブラウザ版の描画（HTML Canvas 2D）。Skia の大きなファイル（約8MB）を読み込まずに済むので、
 * PWA の起動が軽くなる。絵の内容はスマホ版と同じ draw.ts を使う。
 */
export function GameView({ width, height, scale, ref }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const painter = useMemo(() => new CanvasPainter(), []);

  useImperativeHandle(
    ref,
    () => ({
      render(draw) {
        const ctx = canvasRef.current?.getContext('2d');
        if (!ctx) return;
        // 前のフレームを消す（ゲームは背景で塗りつぶすが、チュートリアルの見本は透明の上に描くため）
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
        painter.ctx = ctx;
        draw(painter);
        painter.ctx = null;
      },
    }),
    [dpr, scale, painter],
  );

  return (
    <canvas
      ref={canvasRef}
      width={Math.round(width * dpr)}
      height={Math.round(height * dpr)}
      style={{ width, height, display: 'block' }}
    />
  );
}

class CanvasPainter implements Painter {
  ctx: CanvasRenderingContext2D | null = null;

  rect(x: number, y: number, w: number, h: number, color: string): void {
    const c = this.ctx;
    if (!c) return;
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }

  roundRect(x: number, y: number, w: number, h: number, r: number, color: string): void {
    const c = this.ctx;
    if (!c) return;
    c.fillStyle = color;
    c.beginPath();
    if (typeof c.roundRect === 'function') {
      c.roundRect(x, y, w, h, r);
    } else {
      c.rect(x, y, w, h);
    }
    c.fill();
  }

  circle(cx: number, cy: number, r: number, color: string): void {
    const c = this.ctx;
    if (!c) return;
    c.fillStyle = color;
    c.beginPath();
    c.arc(cx, cy, Math.max(0, r), 0, Math.PI * 2);
    c.fill();
  }

  save(): void {
    this.ctx?.save();
  }

  restore(): void {
    this.ctx?.restore();
  }

  translate(x: number, y: number): void {
    this.ctx?.translate(x, y);
  }

  rotate(rad: number): void {
    this.ctx?.rotate(rad);
  }
}

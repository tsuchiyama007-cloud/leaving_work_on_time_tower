import { Canvas, Picture, Skia, type SkCanvas, type SkPaint, type SkPicture } from '@shopify/react-native-skia';
import { useImperativeHandle, useMemo, useState, type Ref } from 'react';
import type { Painter } from './painter';

export interface GameViewHandle {
  /** 1フレーム分を描く。描画処理は Painter を通して行う。 */
  render(draw: (p: Painter) => void): void;
}

interface Props {
  width: number;
  height: number;
  /** ワールド座標 → 画面 px の倍率。 */
  scale: number;
  ref?: Ref<GameViewHandle>;
}

/** スマホ版の描画（Skia）。毎フレーム Picture を記録して差し替える。ブラウザ版は GameView.web.tsx。 */
export function GameView({ width, height, scale, ref }: Props) {
  const [picture, setPicture] = useState<SkPicture | null>(null);
  const painter = useMemo(() => new SkiaPainter(), []);

  useImperativeHandle(
    ref,
    () => ({
      render(draw) {
        const recorder = Skia.PictureRecorder();
        const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
        canvas.scale(scale, scale);
        painter.canvas = canvas;
        draw(painter);
        painter.canvas = null;
        setPicture(recorder.finishRecordingAsPicture());
      },
    }),
    [width, height, scale, painter],
  );

  return <Canvas style={{ width, height }}>{picture ? <Picture picture={picture} /> : null}</Canvas>;
}

class SkiaPainter implements Painter {
  canvas: SkCanvas | null = null;
  private readonly paints = new Map<string, SkPaint>();

  private paint(color: string): SkPaint {
    let p = this.paints.get(color);
    if (!p) {
      if (this.paints.size > 256) this.paints.clear();
      p = Skia.Paint();
      p.setAntiAlias(true);
      p.setColor(Skia.Color(color));
      this.paints.set(color, p);
    }
    return p;
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.canvas?.drawRect(Skia.XYWHRect(x, y, w, h), this.paint(color));
  }

  roundRect(x: number, y: number, w: number, h: number, r: number, color: string): void {
    this.canvas?.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), this.paint(color));
  }

  circle(cx: number, cy: number, r: number, color: string): void {
    this.canvas?.drawCircle(cx, cy, r, this.paint(color));
  }

  save(): void {
    this.canvas?.save();
  }

  restore(): void {
    this.canvas?.restore();
  }

  translate(x: number, y: number): void {
    this.canvas?.translate(x, y);
  }

  rotate(rad: number): void {
    this.canvas?.rotate((rad * 180) / Math.PI, 0, 0);
  }
}

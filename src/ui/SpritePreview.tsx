import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { drawPreview, previewSize, type PreviewTarget } from '../render/draw';
import { GameView, type GameViewHandle } from '../render/GameView';

/**
 * プレイ中と同じ絵で、敵・障害物・アイテムを1つ表示する（チュートリアル用）。
 * 描画はゲームと同じ draw.ts を使うので、ゲームの絵を変えればここも変わる。少しだけ動く（回転・点滅など）。
 */
export function SpritePreview({ target, box = 52, animate = true }: { target: PreviewTarget; box?: number; animate?: boolean }) {
  const ref = useRef<GameViewHandle>(null);
  const { w, h } = previewSize(target);
  const scale = Math.min(box / w, box / h);
  useEffect(() => {
    const start = Date.now();
    const draw = () => ref.current?.render((p) => drawPreview(p, target, (Date.now() - start) / 1000 + 0.3));
    draw();
    if (!animate) return;
    const id = setInterval(draw, 90);
    return () => clearInterval(id);
  }, [target, animate]);
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }} testID={`sprite-${target.kind}-${target.id}`}>
      <GameView ref={ref} width={Math.ceil(w * scale)} height={Math.ceil(h * scale)} scale={scale} />
    </View>
  );
}

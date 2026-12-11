import { useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TouchInput } from './TouchInput';

/**
 * ブラウザ用の入力レイヤー。Pointer Events でタッチとマウスを同じように扱う。
 * パソコンでの確認用にキーボード操作も受け付ける（SPEC_NOTES.md 参照）：
 *   ← → / A D：移動　Space / J：攻撃　Shift / K：特殊能力　（一時停止は Esc / P。GameScreen 側で処理）
 */
export function InputLayer({ input }: { input: TouchInput }) {
  const ref = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    if (!node) return;
    node.style.touchAction = 'none';
    (node.style as unknown as Record<string, string>).userSelect = 'none';
    (node.style as unknown as Record<string, string>).webkitUserSelect = 'none';

    const pos = (e: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      try {
        node.setPointerCapture(e.pointerId);
      } catch {
        // 一部の環境では使えないが、動作には支障がない
      }
      const p = pos(e);
      input.down(e.pointerId, p.x, p.y);
    };
    const onMove = (e: PointerEvent) => {
      input.move(e.pointerId, pos(e).x);
    };
    const onUp = (e: PointerEvent) => input.up(e.pointerId);
    const noMenu = (e: Event) => e.preventDefault();

    const KEYS: Record<string, 'left' | 'right' | 'fire' | 'ability'> = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      Space: 'fire',
      KeyJ: 'fire',
      ShiftLeft: 'ability',
      ShiftRight: 'ability',
      KeyK: 'ability',
    };
    const onKey = (pressed: boolean) => (e: KeyboardEvent) => {
      const k = KEYS[e.code];
      if (!k) return;
      e.preventDefault();
      if (e.repeat && k === 'ability') return;
      input.key(k, pressed);
    };
    const keyDown = onKey(true);
    const keyUp = onKey(false);
    const blur = () => input.reset();

    node.addEventListener('pointerdown', onDown);
    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerup', onUp);
    node.addEventListener('pointercancel', onUp);
    node.addEventListener('contextmenu', noMenu);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    return () => {
      node.removeEventListener('pointerdown', onDown);
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerup', onUp);
      node.removeEventListener('pointercancel', onUp);
      node.removeEventListener('contextmenu', noMenu);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
    };
  }, [input]);

  return <View ref={ref} style={StyleSheet.absoluteFill} />;
}

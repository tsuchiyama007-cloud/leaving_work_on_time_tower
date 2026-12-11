import { useRef, type ComponentRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import type { TouchInput } from './TouchInput';

/**
 * スマホ用の入力レイヤー（画面全体に重ねる透明な View）。
 * 複数の指を同時に扱うため、タッチイベントの changedTouches を指ごとに処理する。
 * ブラウザ版は InputLayer.web.tsx。
 */
export function InputLayer({ input }: { input: TouchInput }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });

  const measure = () => {
    ref.current?.measureInWindow((x: number, y: number) => {
      origin.current = { x, y };
    });
  };

  const each = (e: GestureResponderEvent, fn: (id: number, x: number, y: number) => void) => {
    for (const t of e.nativeEvent.changedTouches) {
      fn(Number(t.identifier), t.pageX - origin.current.x, t.pageY - origin.current.y);
    }
  };

  return (
    <View
      ref={ref}
      style={StyleSheet.absoluteFill}
      onLayout={measure}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onTouchStart={(e) => each(e, (id, x, y) => input.down(id, x, y))}
      onTouchMove={(e) => each(e, (id, x) => input.move(id, x))}
      onTouchEnd={(e) => each(e, (id) => input.up(id))}
      onTouchCancel={(e) => each(e, (id) => input.up(id))}
    />
  );
}

import { View } from 'react-native';

/** 主人公（普通のサラリーマン）。ゲームと同じ素朴な2Dの絵で、リアルな背景との落差を出す。 */
export function HeroFigure({ size, tilt = 0 }: { size: number; tilt?: number }) {
  const u = size / 10;
  return (
    <View style={{ width: size * 0.7, height: size, transform: [{ rotate: `${tilt}deg` }] }}>
      {/* 体 */}
      <View style={{ position: 'absolute', left: u * 0.6, top: u * 4.2, width: u * 5.8, height: u * 5.4, borderRadius: u * 1.4, backgroundColor: '#1e3a8a' }} />
      {/* シャツとネクタイ */}
      <View style={{ position: 'absolute', left: u * 2.8, top: u * 4.2, width: u * 1.4, height: u * 2.6, backgroundColor: '#f8fafc' }} />
      <View style={{ position: 'absolute', left: u * 3.15, top: u * 4.5, width: u * 0.7, height: u * 2.2, backgroundColor: '#dc2626' }} />
      {/* 腕（こぶしを握る） */}
      <View style={{ position: 'absolute', left: -u * 0.2, top: u * 4.6, width: u * 1.2, height: u * 3.4, borderRadius: u * 0.6, backgroundColor: '#1e3a8a' }} />
      <View style={{ position: 'absolute', left: u * 6.0, top: u * 2.6, width: u * 1.2, height: u * 3.4, borderRadius: u * 0.6, backgroundColor: '#1e3a8a', transform: [{ rotate: '-20deg' }] }} />
      <View style={{ position: 'absolute', left: u * 6.1, top: u * 2.0, width: u * 1.3, height: u * 1.3, borderRadius: u, backgroundColor: '#fcd34d' }} />
      {/* 頭 */}
      <View style={{ position: 'absolute', left: u * 1.4, top: u * 0.6, width: u * 4.2, height: u * 4.0, borderRadius: u * 2.1, backgroundColor: '#fcd34d' }} />
      <View style={{ position: 'absolute', left: u * 1.2, top: u * 0.3, width: u * 4.6, height: u * 1.6, borderTopLeftRadius: u * 2.3, borderTopRightRadius: u * 2.3, backgroundColor: '#3f2a1d' }} />
      {/* 目（決意） */}
      <View style={{ position: 'absolute', left: u * 2.3, top: u * 2.3, width: u * 0.8, height: u * 0.5, backgroundColor: '#111827' }} />
      <View style={{ position: 'absolute', left: u * 3.9, top: u * 2.3, width: u * 0.8, height: u * 0.5, backgroundColor: '#111827' }} />
    </View>
  );
}

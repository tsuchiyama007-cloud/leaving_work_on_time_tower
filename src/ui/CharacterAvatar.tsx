import { StyleSheet, View } from 'react-native';
import { skinById, defaultSkinFor } from '../data/skins';

/** キャラクターの見た目（画面用。ゲーム中の絵と同じ配色）。 */
export function CharacterAvatar({ characterId, skinId, size = 64, locked = false }: { characterId: string; skinId?: string; size?: number; locked?: boolean }) {
  const skin = (skinId ? skinById(skinId) : undefined) ?? defaultSkinFor(characterId);
  const c = locked
    ? { suit: '#9ca3af', tie: '#9ca3af', shirt: '#d1d5db', hair: '#6b7280', accent: '#6b7280' }
    : skin.colors;
  const k = size / 64;
  const face = locked ? '#d1d5db' : '#f4c9a0';
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.abs, { left: 14 * k, top: 26 * k, width: 36 * k, height: 36 * k, borderRadius: 9 * k, backgroundColor: c.suit }]} />
      <View style={[styles.abs, { left: 27 * k, top: 26 * k, width: 10 * k, height: 16 * k, backgroundColor: c.shirt }]} />
      <View style={[styles.abs, { left: 29.5 * k, top: 28 * k, width: 5 * k, height: 14 * k, backgroundColor: c.tie }]} />
      <View style={[styles.abs, { left: 20 * k, top: 4 * k, width: 24 * k, height: 24 * k, borderRadius: 12 * k, backgroundColor: face }]} />
      {characterId === 'manager' ? (
        <>
          <View style={[styles.abs, { left: 20 * k, top: 10 * k, width: 4 * k, height: 8 * k, backgroundColor: c.hair }]} />
          <View style={[styles.abs, { left: 40 * k, top: 10 * k, width: 4 * k, height: 8 * k, backgroundColor: c.hair }]} />
          <View style={[styles.abs, { left: 26 * k, top: 21 * k, width: 12 * k, height: 3 * k, borderRadius: 2 * k, backgroundColor: c.hair }]} />
        </>
      ) : (
        <View style={[styles.abs, { left: 19 * k, top: 2 * k, width: 26 * k, height: 10 * k, borderRadius: 5 * k, backgroundColor: c.hair }]} />
      )}
      {characterId === 'clerk' && (
        <>
          <View style={[styles.abs, { left: 23 * k, top: 15 * k, width: 7 * k, height: 4 * k, backgroundColor: c.accent }]} />
          <View style={[styles.abs, { left: 34 * k, top: 15 * k, width: 7 * k, height: 4 * k, backgroundColor: c.accent }]} />
        </>
      )}
      {characterId === 'legend' && (
        <View style={[styles.abs, { left: 22 * k, top: 14 * k, width: 20 * k, height: 5 * k, borderRadius: 2 * k, backgroundColor: c.accent }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ abs: { position: 'absolute' } });

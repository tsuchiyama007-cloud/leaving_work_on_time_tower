import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { isSoundEnabled, setSoundEnabled } from '../audio/sound';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BigButton } from '../ui/BigButton';
import { THEME } from '../ui/theme';

/** ホーム画面（Phase 1 は「出社する！」のみ。DAILY・RANKING などは後のフェーズ）。 */
export function HomeScreen({ onPlay }: { onPlay: () => void }) {
  const insets = useSafeAreaInsets();
  const [sound, setSound] = useState(isSoundEnabled());
  return (
    <View style={[styles.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.titleArea}>
        <Text style={styles.company}>株式会社ブラック</Text>
        <Text style={styles.title}>定時退社{'\n'}タワー</Text>
        <View style={styles.clock}>
          <Text style={styles.clockText}>17:59</Text>
        </View>
        <Text style={styles.tagline}>今日こそ、絶対に定時で帰る。</Text>
      </View>
      <View style={styles.buttons}>
        <BigButton label="出社する！" onPress={onPlay} testID="play-button" style={styles.play} />
        <Pressable
          accessibilityRole="button"
          testID="sound-toggle"
          onPress={() => {
            setSoundEnabled(!sound);
            setSound(!sound);
          }}
          style={styles.soundButton}
        >
          <Text style={styles.soundText}>サウンド：{sound ? 'オン' : 'オフ'}</Text>
        </Pressable>
        {Platform.OS === 'web' && (
          <Text style={styles.note}>パソコン：← → 移動・Space 攻撃・Shift 有給休暇・Esc 一時停止</Text>
        )}
        <Text style={styles.version}>Phase 2 プロトタイプ</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg, paddingHorizontal: 24, justifyContent: 'space-between' },
  titleArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  company: {
    color: '#cbd5e1',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 4,
    marginBottom: 12,
  },
  title: {
    color: '#fff',
    fontSize: 48,
    lineHeight: 56,
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: THEME.primary,
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 0,
  },
  clock: {
    marginTop: 24,
    backgroundColor: '#0b1222',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: '#334155',
  },
  clockText: { color: '#ff5a4f', fontSize: 32, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: 3 },
  tagline: { color: '#e2e8f0', fontSize: 15, marginTop: 18, fontWeight: '600' },
  buttons: { gap: 10, alignItems: 'stretch' },
  play: { minHeight: 64 },
  note: { color: '#94a3b8', fontSize: 12, textAlign: 'center' },
  soundButton: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)' },
  soundText: { color: '#e2e8f0', fontSize: 14, fontWeight: '700' },
  version: { color: '#64748b', fontSize: 11, textAlign: 'center' },
});

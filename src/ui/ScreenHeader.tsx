import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME } from './theme';

/** 画面上部の見出し（戻るボタン・題名・所持コイン）。 */
export function ScreenHeader({ title, coins, onBack }: { title: string; coins?: number; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.row, { paddingTop: insets.top + 8 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="戻る" onPress={onBack} hitSlop={10} style={styles.back} testID="back-button">
        <Text style={styles.backText}>‹ 戻る</Text>
      </Pressable>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.right}>{coins !== undefined && <CoinBadge coins={coins} />}</View>
    </View>
  );
}

export function CoinBadge({ coins }: { coins: number }) {
  return (
    <View style={styles.coin} testID="coin-badge">
      <View style={styles.coinIcon} />
      <Text style={styles.coinText}>{coins.toLocaleString()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8, backgroundColor: THEME.bg },
  back: { minWidth: 70, paddingVertical: 6 },
  backText: { color: '#e2e8f0', fontSize: 16, fontWeight: '800' },
  title: { flex: 1, textAlign: 'center', color: '#fff', fontSize: 18, fontWeight: '900' },
  right: { minWidth: 70, alignItems: 'flex-end' },
  coin: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 },
  coinIcon: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#facc15', borderWidth: 2, borderColor: '#ca8a04' },
  coinText: { color: '#fde68a', fontWeight: '900', fontSize: 14, fontVariant: ['tabular-nums'] },
});

import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CLEAR_MESSAGES, GAME_OVER_MESSAGES, GOAL_NAMES, ROUTE_NAMES, pickMessage } from '../game/messages';
import { formatDiff, formatTime, type RunResult } from '../game/result';
import type { RecordUpdate } from '../save/sessionRecords';
import { BigButton } from '../ui/BigButton';
import { THEME } from '../ui/theme';

interface Props {
  result: RunResult;
  record: RecordUpdate;
  onRetry: () => void;
  onHome: () => void;
}

/** リザルト画面（GAME_SPEC 12.4）。「もう一度出社する！」を最も目立たせる。 */
export function ResultScreen({ result, record, onRetry, onHome }: Props) {
  const insets = useSafeAreaInsets();
  const cleared = result.cleared;
  const message = pickMessage(cleared ? CLEAR_MESSAGES : GAME_OVER_MESSAGES, result.time * 7 + result.kills);
  const diff = cleared && record.previousBest !== null ? result.time - record.previousBest : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.status, { color: cleared ? THEME.clear : THEME.gameOver }]} testID="result-status">
          {cleared ? 'CLEAR' : 'GAME OVER'}
        </Text>
        <Text style={styles.message}>{message}</Text>

        <View style={styles.card}>
          {cleared ? (
            <>
              <Text style={styles.label}>クリアタイム</Text>
              <Text style={styles.time} testID="result-time">
                {formatTime(result.time)}
              </Text>
              {record.isNewBest && <Text style={styles.best}>自己ベスト更新！</Text>}
              {diff !== null && (
                <Text style={[styles.diff, { color: diff <= 0 ? THEME.clear : THEME.primary }]}>
                  自己ベストとの差 {formatDiff(diff)}
                </Text>
              )}
            </>
          ) : (
            <>
              <Text style={styles.label}>勤務時間</Text>
              <Text style={[styles.time, styles.timeSub]}>{formatTime(result.time)}</Text>
            </>
          )}

          <View style={styles.rows}>
            <Row label="スコア" value={result.score.toLocaleString()} />
            <Row label="撃破数" value={`${result.kills}`} />
            <Row label="獲得コイン" value={`${result.coins}`} />
            <Row label="アイテム取得" value={`${result.itemsCollected}`} />
            <Row label="被ダメージ" value={`${result.damageTaken}`} />
            <Row label="ゴール方式" value={GOAL_NAMES[result.goalType] ?? result.goalType} />
            <Row label="ルート" value={result.route ? ROUTE_NAMES[result.route] ?? result.route : '—'} />
          </View>
          <Text style={styles.seed}>
            ステージ番号 {result.seed}（{result.generatorVersion}）{result.usedFallback ? '・既定パターン' : ''}
          </Text>
        </View>
      </ScrollView>

      <View style={styles.buttons}>
        <BigButton label="もう一度出社する！" onPress={onRetry} testID="retry-button" style={styles.retry} />
        <View style={styles.subButtons}>
          <BigButton label="ランキング" variant="secondary" disabled style={styles.sub} />
          <BigButton label="ホーム" variant="secondary" onPress={onHome} style={styles.sub} testID="home-button" />
        </View>
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg, paddingHorizontal: 20 },
  scroll: { alignItems: 'center', paddingVertical: 12 },
  status: { fontSize: 44, fontWeight: '900', letterSpacing: 2 },
  message: { color: '#e2e8f0', fontSize: 16, fontWeight: '700', marginTop: 4, marginBottom: 16, textAlign: 'center' },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: 20, padding: 20, alignItems: 'center' },
  label: { color: THEME.textSub, fontSize: 13, fontWeight: '700' },
  time: { fontSize: 44, fontWeight: '900', color: THEME.text, fontVariant: ['tabular-nums'] },
  timeSub: { fontSize: 32, color: THEME.textSub },
  best: { color: THEME.primary, fontWeight: '900', fontSize: 15, marginTop: 2 },
  diff: { fontWeight: '800', fontSize: 14, marginTop: 2 },
  rows: { width: '100%', marginTop: 16, gap: 8 },
  seed: { marginTop: 10, color: '#9ca3af', fontSize: 11 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 6,
  },
  rowLabel: { color: THEME.textSub, fontSize: 15 },
  rowValue: { color: THEME.text, fontSize: 15, fontWeight: '800' },
  buttons: { gap: 10, paddingTop: 12 },
  retry: { minHeight: 64 },
  subButtons: { flexDirection: 'row', gap: 10 },
  sub: { flex: 1, minHeight: 48 },
});

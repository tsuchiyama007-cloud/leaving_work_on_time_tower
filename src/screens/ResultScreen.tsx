import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CLEAR_MESSAGES, GAME_OVER_MESSAGES, GOAL_NAMES, ROUTE_NAMES, pickMessage } from '../game/messages';
import { achievementById } from '../data/achievements';
import { COLLECTION } from '../data/collection';
import { titleById } from '../data/titles';
import { formatDiff, formatTime, type RunResult } from '../game/result';
import type { RunReward } from '../meta/progress';
import type { SendOutcome } from '../online/sync';
import { BigButton } from '../ui/BigButton';
import { THEME } from '../ui/theme';

interface Props {
  result: RunResult;
  reward: RunReward;
  /** ランキング送信の状況（null はオンライン機能なし）。 */
  online: SendOutcome | 'sending' | null;
  onRetry: () => void;
  onHome: () => void;
  onRanking: (() => void) | null;
}

const BOARD_LABEL = (board: string): string | null => {
  const [kind, period, , character] = board.split(':');
  if (character) return null; // キャラ別は省略（ランキング画面で見られる）
  const week = period?.startsWith('w') ? '今週の' : '';
  if (kind === 'fastest') return `${week}最速退社`;
  if (kind === 'score') return `${week}ハイスコア`;
  if (kind === 'daily') return '本日のデイリー';
  return null;
};

/** リザルト画面（GAME_SPEC 12.4）。「もう一度出社する！」を最も目立たせる。 */
export function ResultScreen({ result, reward, online, onRetry, onHome, onRanking }: Props) {
  const record = reward;
  const daily = result.mode === 'daily';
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
        {daily && <Text style={styles.dailyTag}>デイリーチャレンジ</Text>}

        <View style={styles.card}>
          {cleared ? (
            <>
              <Text style={styles.label}>クリアタイム</Text>
              <Text style={styles.time} testID="result-time">
                {formatTime(result.time)}
              </Text>
              {record.isNewBest && <Text style={styles.best}>{daily ? '本日のベスト更新！' : '自己ベスト更新！'}</Text>}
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
            <Row label="アイテム取得" value={`${result.itemsCollected}`} />
            <Row label="被ダメージ" value={`${result.damageTaken}`} />
            <Row label="ゴール方式" value={GOAL_NAMES[result.goalType] ?? result.goalType} />
            <Row label="ルート" value={result.route ? ROUTE_NAMES[result.route] ?? result.route : '—'} />
          </View>
          <Text style={styles.seed}>
            ステージ番号 {result.seed}（{result.generatorVersion}）{result.usedFallback ? '・既定パターン' : ''}
          </Text>
        </View>

        {online !== null && (
          <View style={styles.onlineBox} testID="online-status">
            {online === 'sending' && <Text style={styles.onlineText}>ランキングに送信中…</Text>}
            {online === 'offline' && <Text style={styles.onlineText}>オフラインのため送信待ちです。次に通信できたときに送ります。</Text>}
            {online !== 'sending' && online !== 'offline' && online.verdict === 'held' && (
              <Text style={styles.onlineText}>記録を確認中です（ランキングへの反映は保留されました）。</Text>
            )}
            {online !== 'sending' && online !== 'offline' && online.verdict === 'rejected' && (
              <Text style={styles.onlineText}>この記録はランキングの対象外です。</Text>
            )}
            {online !== 'sending' && online !== 'offline' && online.verdict === 'ok' &&
              online.ranks
                .map((r) => ({ label: BOARD_LABEL(r.board), rank: r.rank }))
                .filter((r): r is { label: string; rank: number } => r.label !== null)
                .map((r) => (
                  <Text key={r.label} style={styles.onlineRank}>
                    {r.label}　{r.rank} 位
                  </Text>
                ))}
          </View>
        )}

        <View style={[styles.card, styles.rewardCard]} testID="reward-card">
          <Text style={styles.rewardTitle}>今回の報酬</Text>
          <View style={styles.rows}>
            <Row label="拾ったコイン" value={`${reward.coinsPicked}`} />
            <Row label="撃破ボーナス" value={`${reward.coinsFromKills}`} />
            {reward.coinsFromClear > 0 && <Row label="クリア報酬" value={`${reward.coinsFromClear}`} />}
            {reward.coinsFromAchievements > 0 && <Row label="実績報酬" value={`${reward.coinsFromAchievements}`} />}
            {reward.coinsFromLevelUp > 0 && <Row label="レベルアップ報酬" value={`${reward.coinsFromLevelUp}`} />}
            <Row label="獲得コイン 合計" value={`+${reward.totalCoins}`} />
            <Row label="経験値" value={`+${reward.exp}`} />
          </View>
          {reward.levelAfter > reward.levelBefore && <Text style={styles.news}>社員レベルが {reward.levelAfter} に上がった！</Text>}
          {reward.newAchievements.map((id) => (
            <Text key={id} style={styles.news}>
              実績解除：{achievementById(id)?.name}
            </Text>
          ))}
          {reward.newTitles.map((id) => (
            <Text key={id} style={styles.news}>
              称号獲得：{titleById(id)?.name}
            </Text>
          ))}
          {reward.newCollection.length > 0 && (
            <Text style={styles.newsSub}>
              図鑑に登録：{reward.newCollection.map((id) => COLLECTION.find((c) => c.id === id)?.name).join('、')}
            </Text>
          )}
          {!result.cleared && <Text style={styles.newsSub}>ゲームオーバーでも、コイン・経験値・図鑑・実績の進み具合は残ります。</Text>}
        </View>
      </ScrollView>

      <View style={styles.buttons}>
        <BigButton label={daily ? 'もう一度挑戦する！' : 'もう一度出社する！'} onPress={onRetry} testID="retry-button" style={styles.retry} />
        <View style={styles.subButtons}>
          <BigButton
            label={onRanking ? 'ランキング' : 'ランキング（準備中）'}
            variant="secondary"
            disabled={!onRanking}
            onPress={onRanking ?? undefined}
            style={styles.sub}
            testID="ranking-button"
          />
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
  dailyTag: { color: '#bfdbfe', fontWeight: '900', marginTop: -10, marginBottom: 10 },
  rewardCard: { marginTop: 12 },
  onlineBox: { width: '100%', maxWidth: 420, marginTop: 12, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, padding: 10, alignItems: 'center', gap: 2 },
  onlineText: { color: '#e2e8f0', fontSize: 13, textAlign: 'center' },
  onlineRank: { color: '#fde68a', fontSize: 16, fontWeight: '900' },
  rewardTitle: { fontWeight: '900', fontSize: 16, color: THEME.text },
  news: { marginTop: 6, color: THEME.primary, fontWeight: '900', fontSize: 14, textAlign: 'center' },
  newsSub: { marginTop: 6, color: THEME.textSub, fontSize: 12, textAlign: 'center' },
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

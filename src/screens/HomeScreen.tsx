import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHARACTERS } from '../data/characters';
import { GOALS } from '../data/goals';
import { titleById } from '../data/titles';
import { formatTime } from '../game/result';
import { dailySeedData } from '../meta/daily';
import { expForLevel, levelForExp } from '../meta/progress';
import { selectedSkinId, type SaveData } from '../save/saveData';
import type { LoadStatus } from '../save/saveManager';
import { BigButton } from '../ui/BigButton';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { CoinBadge } from '../ui/ScreenHeader';
import { THEME } from '../ui/theme';

interface Props {
  save: SaveData;
  today: string;
  loadStatus: LoadStatus;
  onPlay: () => void;
  onDaily: () => void;
  onCharacters: () => void;
  onCollection: () => void;
  onRanking: (() => void) | null;
  onSettings: () => void;
  onStory: () => void;
}

/** ホーム画面（GAME_SPEC 16章）。ランキングは Phase 4。 */
export function HomeScreen({ save, today, loadStatus, onPlay, onDaily, onCharacters, onCollection, onRanking, onSettings, onStory }: Props) {
  const insets = useSafeAreaInsets();
  // 小さい画面（iPhone SE など）では、タイトルとボタンを詰めて表示する
  const compact = useWindowDimensions().height < 700;
  const level = levelForExp(save.exp);
  const from = expForLevel(level);
  const to = expForLevel(level + 1);
  const ratio = Math.min(1, (save.exp - from) / (to - from));
  const charId = save.characters.selected;
  const daily = dailySeedData(today);
  const dailyDone = save.daily.date === today && save.daily.cleared;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 14 }]}>
      <View style={styles.topBar}>
        <View style={styles.rank}>
          <Text style={styles.level} testID="home-level">
            Lv.{level}
          </Text>
          <View style={styles.expOuter}>
            <View style={[styles.expInner, { width: `${ratio * 100}%` }]} />
          </View>
        </View>
        <CoinBadge coins={save.coins} />
      </View>

      {loadStatus === 'recovered' && <Text style={styles.warn}>セーブデータの一部が読めなかったため、1つ前の保存から復旧しました。</Text>}
      {loadStatus === 'reset' && <Text style={styles.warn}>セーブデータが読めなかったため、最初から始めます。</Text>}

      <ScrollView contentContainerStyle={styles.center} showsVerticalScrollIndicator={false}>
        <Text style={styles.company}>株式会社ブラック</Text>
        <Text style={[styles.title, compact && styles.titleCompact]}>定時退社{'\n'}タワー</Text>
        {!compact && (
          <View style={styles.clock}>
            <Text style={styles.clockText}>17:59</Text>
          </View>
        )}
        <Pressable onPress={onCharacters} style={styles.player} testID="home-character">
          <CharacterAvatar characterId={charId} skinId={selectedSkinId(save, charId)} size={56} />
          <View>
            <Text style={styles.playerTitle}>{titleById(save.titles.selected)?.name ?? ''}</Text>
            <Text style={styles.playerName}>{CHARACTERS[charId].name}</Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onStory} style={[styles.story, compact && styles.storyCompact]} testID="story-button">
          <Text style={styles.storyText}>🎬 あらすじ＆チュートリアル</Text>
        </Pressable>
      </ScrollView>

      <View style={[styles.buttons, compact && styles.buttonsCompact]}>
        <BigButton label="出社する！" onPress={onPlay} testID="play-button" style={compact ? styles.playCompact : styles.play} compact={compact} />
        <Pressable accessibilityRole="button" onPress={onDaily} style={[styles.daily, compact && styles.dailyCompact]} testID="daily-button">
          <Text style={styles.dailyLabel}>デイリーチャレンジ {dailyDone ? '✓' : ''}</Text>
          <Text style={styles.dailySub}>
            本日：{GOALS[daily.goalId].name}・新人社員固定
            {save.daily.date === today && save.daily.bestTime !== null ? `・ベスト ${formatTime(save.daily.bestTime)}` : ''}
          </Text>
        </Pressable>
        <View style={styles.row}>
          <BigButton label="キャラクター" variant="secondary" onPress={onCharacters} style={compact ? styles.halfCompact : styles.half} testID="characters-button" compact={compact} />
          <BigButton label="コレクション" variant="secondary" onPress={onCollection} style={compact ? styles.halfCompact : styles.half} testID="collection-button" compact={compact} />
        </View>
        <View style={styles.row}>
          <Pressable accessibilityRole="button" testID="settings-button" onPress={onSettings} style={styles.small}>
            <Text style={styles.smallText}>設定</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!onRanking}
            onPress={onRanking ?? undefined}
            style={[styles.small, !onRanking && { opacity: 0.5 }]}
            testID="home-ranking"
          >
            <Text style={styles.smallText}>{onRanking ? 'ランキング' : 'ランキング（準備中）'}</Text>
          </Pressable>
        </View>
        {save.online.pending.length > 0 && (
          <Text style={styles.note}>ランキング送信待ち：{save.online.pending.length} 件</Text>
        )}
        {Platform.OS === 'web' && <Text style={styles.note}>パソコン：← → 移動・Space 攻撃・Shift 特殊能力・Esc 一時停止</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  story: {
    marginTop: 14,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderColor: '#fcd34d',
    borderWidth: 2,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  storyCompact: { marginTop: 8, paddingVertical: 6 },
  storyText: { color: '#fcd34d', fontWeight: '900', fontSize: 14 },
  root: { flex: 1, backgroundColor: THEME.bg, paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  level: { color: '#fff', fontWeight: '900', fontSize: 16 },
  expOuter: { width: 90, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  expInner: { height: '100%', backgroundColor: '#22c55e' },
  warn: { marginTop: 8, color: '#fde68a', fontSize: 12, textAlign: 'center' },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  company: { color: '#cbd5e1', fontSize: 13, fontWeight: '700', letterSpacing: 4, marginBottom: 8 },
  titleCompact: { fontSize: 34, lineHeight: 40 },
  buttonsCompact: { gap: 7 },
  playCompact: { minHeight: 50 },
  dailyCompact: { paddingVertical: 6 },
  halfCompact: { flex: 1, minHeight: 42, paddingVertical: 6 },
  title: {
    color: '#fff',
    fontSize: 44,
    lineHeight: 52,
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: THEME.primary,
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 0,
  },
  clock: { marginTop: 14, backgroundColor: '#0b1222', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 4, borderWidth: 2, borderColor: '#334155' },
  clockText: { color: '#ff5a4f', fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: 3 },
  player: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  playerTitle: { color: '#fde68a', fontSize: 12, fontWeight: '800' },
  playerName: { color: '#fff', fontSize: 16, fontWeight: '900' },
  buttons: { gap: 10 },
  play: { minHeight: 62 },
  daily: { backgroundColor: '#1e3a8a', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', borderBottomWidth: 4, borderBottomColor: '#172554' },
  dailyLabel: { color: '#fff', fontWeight: '900', fontSize: 17 },
  dailySub: { color: '#bfdbfe', fontSize: 12, marginTop: 2, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, minHeight: 48 },
  small: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)' },
  smallText: { color: '#e2e8f0', fontSize: 13, fontWeight: '700' },
  note: { color: '#94a3b8', fontSize: 11, textAlign: 'center' },
});

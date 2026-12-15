import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHARACTERS, CHARACTER_IDS } from '../data/characters';
import { GOALS, GOAL_IDS } from '../data/goals';
import type { GoalId } from '../data/types';
import { formatTime } from '../game/result';
import { dailyKey, previousDay } from '../meta/daily';
import { dailyBoard, fastestBoard, scoreBoard, weekPeriod } from '../online/boards';
import { OfflineError, type RankingApi } from '../online/client';
import { ensureRegistered } from '../online/sync';
import type { LeaderboardResponse } from '../online/types';
import type { SaveData } from '../save/saveData';
import { ScreenHeader } from '../ui/ScreenHeader';
import { THEME } from '../ui/theme';

export interface RankingSelection {
  kind: 'fastest' | 'score' | 'daily';
  goal: GoalId;
  period: 'all' | 'week';
  characterId: string | null;
  day: 'today' | 'yesterday';
}

export const DEFAULT_SELECTION: RankingSelection = { kind: 'fastest', goal: 'timecard', period: 'all', characterId: null, day: 'today' };

interface Props {
  save: SaveData;
  api: RankingApi;
  initial: RankingSelection;
  onSaveChange: (save: SaveData) => void;
  onBack: () => void;
}

/** ランキング画面（GAME_SPEC 12.2）。最速退社（ゴール別・キャラ別）、ハイスコア、週間、デイリー。 */
export function RankingScreen({ save, api, initial, onSaveChange, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const [sel, setSel] = useState<RankingSelection>(initial);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'offline' | 'error'>('loading');

  const board =
    sel.kind === 'daily'
      ? dailyBoard(sel.day === 'today' ? dailyKey() : previousDay(dailyKey()))
      : sel.kind === 'score'
        ? scoreBoard(sel.period === 'all' ? 'all' : weekPeriod())
        : fastestBoard(sel.period === 'all' ? 'all' : weekPeriod(), sel.goal, sel.characterId ?? undefined);

  const load = useCallback(async () => {
    setState('loading');
    try {
      // 初めてなら匿名プレイヤーとして登録（自分の順位を出すため）
      const s = await ensureRegistered(save, api);
      if (s !== save) onSaveChange(s);
      const r = await api.leaderboard(board, s.online.token);
      setData(r);
      setState('ready');
    } catch (e) {
      setState(e instanceof OfflineError ? 'offline' : 'error');
    }
    // save は登録のときだけ使う（毎回読み直さない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, api]);

  useEffect(() => {
    load();
  }, [load]);

  const isTime = sel.kind !== 'score';
  const fmt = (v: number) => (isTime ? formatTime(v) : `${v.toLocaleString()} 点`);

  return (
    <View style={styles.root}>
      <ScreenHeader title="ランキング" onBack={onBack} />
      <Text style={styles.me} testID="ranking-name">
        あなたの表示名：{save.online.name ?? '（未登録）'}
      </Text>
      <View style={styles.tabs}>
        {(
          [
            ['fastest', '最速退社'],
            ['score', 'ハイスコア'],
            ['daily', 'デイリー'],
          ] as const
        ).map(([k, label]) => (
          <Chip key={k} label={label} on={sel.kind === k} onPress={() => setSel({ ...sel, kind: k })} testID={`rk-${k}`} big />
        ))}
      </View>

      <View style={styles.filters}>
        {sel.kind === 'fastest' && (
          <View style={styles.row}>
            {GOAL_IDS.map((g) => (
              <Chip key={g} label={GOALS[g].name.replace('脱出', '')} on={sel.goal === g} onPress={() => setSel({ ...sel, goal: g })} testID={`rk-goal-${g}`} />
            ))}
          </View>
        )}
        {sel.kind !== 'daily' ? (
          <View style={styles.row}>
            <Chip label="全期間" on={sel.period === 'all'} onPress={() => setSel({ ...sel, period: 'all' })} />
            <Chip label="今週" on={sel.period === 'week'} onPress={() => setSel({ ...sel, period: 'week' })} testID="rk-week" />
          </View>
        ) : (
          <View style={styles.row}>
            <Chip label="今日" on={sel.day === 'today'} onPress={() => setSel({ ...sel, day: 'today' })} />
            <Chip label="昨日" on={sel.day === 'yesterday'} onPress={() => setSel({ ...sel, day: 'yesterday' })} />
          </View>
        )}
        {sel.kind === 'fastest' && (
          <View style={styles.row}>
            <Chip label="全キャラ" on={sel.characterId === null} onPress={() => setSel({ ...sel, characterId: null })} />
            {CHARACTER_IDS.map((c) => (
              <Chip key={c} label={CHARACTERS[c].name.replace('伝説の定時退社マン', '伝説')} on={sel.characterId === c} onPress={() => setSel({ ...sel, characterId: c })} />
            ))}
          </View>
        )}
        {sel.kind === 'daily' && <Text style={styles.note}>デイリーは全員同じステージ・新人社員で競います。</Text>}
      </View>

      <ScrollView contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}>
        {state === 'loading' && <ActivityIndicator color="#fff" style={{ marginTop: 30 }} />}
        {(state === 'offline' || state === 'error') && (
          <View style={styles.message} testID="ranking-offline">
            <Text style={styles.messageText}>
              {state === 'offline' ? 'サーバーにつながりませんでした。通信できる場所でもう一度お試しください。' : 'ランキングを読み込めませんでした。'}
            </Text>
            <Pressable onPress={load} style={styles.retry}>
              <Text style={styles.retryText}>再読み込み</Text>
            </Pressable>
          </View>
        )}
        {state === 'ready' && data && (
          <>
            {data.entries.length === 0 && <Text style={styles.empty}>まだ記録がありません。一番乗りのチャンス！</Text>}
            {data.entries.map((e, i) => (
              <View key={`${e.rank}-${i}`} style={[styles.entry, e.isMe && styles.entryMe]} testID={e.isMe ? 'ranking-me' : undefined}>
                <Text style={[styles.rank, e.rank <= 3 && styles.rankTop]}>{e.rank}</Text>
                <View style={styles.entryMain}>
                  <Text style={styles.name} numberOfLines={1}>
                    {e.name}
                    {e.isMe ? '（あなた）' : ''}
                  </Text>
                  {e.characterId && sel.kind !== 'daily' && <Text style={styles.char}>{CHARACTERS[e.characterId]?.name ?? ''}</Text>}
                </View>
                <Text style={styles.value}>{fmt(e.value)}</Text>
              </View>
            ))}
            {data.me && !data.entries.some((e) => e.isMe) && (
              <View style={[styles.entry, styles.entryMe]} testID="ranking-me">
                <Text style={styles.rank}>{data.me.rank}</Text>
                <View style={styles.entryMain}>
                  <Text style={styles.name}>あなた</Text>
                </View>
                <Text style={styles.value}>{fmt(data.me.value)}</Text>
              </View>
            )}
            <Text style={styles.total}>参加 {data.total} 人</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Chip({ label, on, onPress, testID, big }: { label: string; on: boolean; onPress: () => void; testID?: string; big?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, big && styles.chipBig, on && styles.chipOn]} testID={testID}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  me: { color: '#fde68a', textAlign: 'center', fontSize: 12, fontWeight: '700', marginBottom: 6 },
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 12 },
  filters: { paddingHorizontal: 12, paddingTop: 8, gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)' },
  chipBig: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  chipOn: { backgroundColor: '#fff' },
  chipText: { color: '#e2e8f0', fontWeight: '800', fontSize: 12 },
  chipTextOn: { color: THEME.text },
  note: { color: '#bfdbfe', fontSize: 11 },
  list: { padding: 12, gap: 6 },
  entry: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 10 },
  entryMe: { backgroundColor: '#fef3c7', borderWidth: 2, borderColor: THEME.accent },
  rank: { width: 34, textAlign: 'center', fontWeight: '900', fontSize: 16, color: THEME.textSub },
  rankTop: { color: THEME.primary, fontSize: 18 },
  entryMain: { flex: 1 },
  name: { fontWeight: '800', fontSize: 14, color: THEME.text },
  char: { fontSize: 11, color: THEME.textSub },
  value: { fontWeight: '900', fontSize: 15, color: THEME.text, fontVariant: ['tabular-nums'] },
  empty: { color: '#e2e8f0', textAlign: 'center', marginTop: 30 },
  total: { color: '#94a3b8', textAlign: 'center', fontSize: 12, marginTop: 6 },
  message: { alignItems: 'center', marginTop: 30, gap: 12 },
  messageText: { color: '#e2e8f0', textAlign: 'center' },
  retry: { backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 },
  retryText: { color: THEME.text, fontWeight: '800' },
});

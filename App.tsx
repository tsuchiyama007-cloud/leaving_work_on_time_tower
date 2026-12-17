import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View, useWindowDimensions } from 'react-native';
import { setVibrationEnabled } from './src/audio/haptics';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initSound, setSoundEnabled } from './src/audio/sound';
import { DAILY_CHARACTER_ID } from './src/data/characters';
import type { GoalId } from './src/data/types';
import { newSeed, pickGoal } from './src/game/goalPicker';
import type { RunResult } from './src/game/result';
import { dailyKey, dailySeedData } from './src/meta/daily';
import { applyRunResult, rollDaily, setSound, type RunReward } from './src/meta/progress';
import { OnlineClient } from './src/online/client';
import { API_URL, APP_VERSION, ONLINE_ENABLED } from './src/online/config';
import { enqueueRun, flushPending, type SendOutcome } from './src/online/sync';
import { DEFAULT_SELECTION, RankingScreen, type RankingSelection } from './src/screens/RankingScreen';
import { PrivacyScreen } from './src/screens/PrivacyScreen';
import { StoryScreen } from './src/screens/StoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { deviceStorage } from './src/save/deviceStorage';
import { selectedSkinId, type SaveData } from './src/save/saveData';
import { SaveManager, type LoadStatus } from './src/save/saveManager';
import { CharacterScreen } from './src/screens/CharacterScreen';
import { CollectionScreen } from './src/screens/CollectionScreen';
import { GameScreen } from './src/screens/GameScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { GENERATOR_VERSION, type StageSeedData } from './src/stage/types';
import { THEME } from './src/ui/theme';

interface Run {
  runId: number;
  seedData: StageSeedData;
  characterId: string;
  skinId: string;
}

type Screen =
  | { name: 'home' }
  | { name: 'characters' }
  | { name: 'collection' }
  | { name: 'settings' }
  | { name: 'story' }
  | { name: 'privacy' }
  | { name: 'ranking'; selection: RankingSelection; back: Screen }
  | ({ name: 'game' } & Run)
  | ({ name: 'result'; result: RunResult; reward: RunReward; clientRunId: string | null } & Run);

/** 縦長の比率（パソコンのブラウザで横に広がりすぎないようにする）。 */
const MAX_ASPECT = 0.62;

export default function App() {
  const manager = useMemo(() => new SaveManager(deviceStorage), []);
  const api = useMemo(() => (ONLINE_ENABLED ? new OnlineClient(API_URL) : null), []);
  /** 最後のプレイの送信状況（clientRunId ごと）。 */
  const [sendStatus, setSendStatus] = useState<Record<string, SendOutcome | 'sending'>>({});
  const flushing = useRef(false);
  const [save, setSave] = useState<SaveData | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('new');
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const goalHistory = useRef<GoalId[]>([]);
  const saveRef = useRef<SaveData | null>(null);
  const { width, height } = useWindowDimensions();
  const frameWidth = Math.min(width, height * MAX_ASPECT);
  const today = dailyKey();

  // 起動時にセーブデータを読む（壊れていても起動できる）
  useEffect(() => {
    initSound();
    manager.load().then(({ data, status }) => {
      const rolled = rollDaily(data, dailyKey());
      saveRef.current = rolled;
      setSoundEnabled(rolled.settings.sound);
      setVibrationEnabled(rolled.settings.vibration);
      setSave(rolled);
      setLoadStatus(status);
    });
  }, [manager]);

  /** セーブデータを更新して保存する。 */
  const update = useCallback(
    (next: SaveData) => {
      saveRef.current = next;
      setSave(next);
      manager.save(next);
    },
    [manager],
  );

  /** 送信待ちの記録を送る（同時に二重には動かさない）。通信できなくてもゲームは止めない。 */
  const flush = useCallback(async () => {
    if (!api || flushing.current || !saveRef.current) return;
    if (saveRef.current.online.pending.length === 0 && saveRef.current.online.token) return;
    flushing.current = true;
    try {
      const before = saveRef.current;
      const { save: after, outcomes } = await flushPending(before, api);
      // 送信中にセーブデータが更新されていたら、オンラインの項目だけを反映する
      const current = saveRef.current ?? after;
      const sentIds = new Set([...outcomes.entries()].filter(([, o]) => o !== 'offline').map(([id]) => id));
      const merged: SaveData = {
        ...current,
        online: {
          ...after.online,
          pending: current.online.pending.filter((p) => !sentIds.has(p.clientRunId)),
        },
      };
      update(merged);
      setSendStatus((prev) => {
        const next = { ...prev };
        for (const [id, o] of outcomes) next[id] = o;
        return next;
      });
    } finally {
      flushing.current = false;
    }
  }, [api, update]);

  // 起動時（読み込み後）に、溜まっている記録を送る
  useEffect(() => {
    if (save && api) flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save !== null]);

  /** 設定が変わったら、音・振動にも反映する。 */
  const updateWithSettings = useCallback(
    (next: SaveData) => {
      setSoundEnabled(next.settings.sound);
      setVibrationEnabled(next.settings.vibration);
      update(next);
    },
    [update],
  );

  /** ランキングのデータ（サーバー上）を削除する。端末の進行は残し、送信待ちも捨てる。 */
  const deleteOnlineData = useCallback(async (): Promise<boolean> => {
    const s = saveRef.current;
    if (!api || !s) return false;
    if (s.online.token) {
      try {
        await api.deleteMe(s.online.token);
      } catch {
        return false;
      }
    }
    const cur = saveRef.current ?? s;
    update({ ...cur, online: { playerId: null, token: null, name: null, pending: [] } });
    return true;
  }, [api, update]);

  const toggleSound = useCallback(() => {
    const s = saveRef.current;
    if (!s) return;
    setSoundEnabled(!s.settings.sound);
    update(setSound(s, !s.settings.sound));
  }, [update]);

  /** 通常プレイ：毎回、新しいシードとゴールを決める（同じゴールは続きにくい）。 */
  const startNormal = useCallback((prevRunId = 0) => {
    const s = saveRef.current;
    if (!s) return;
    const goalId = pickGoal(goalHistory.current, Math.random);
    goalHistory.current = [...goalHistory.current.slice(-4), goalId];
    const characterId = s.characters.selected;
    setScreen({
      name: 'game',
      runId: prevRunId + 1,
      seedData: { seed: newSeed(Math.random), generatorVersion: GENERATOR_VERSION, goalId, mode: 'normal' },
      characterId,
      skinId: selectedSkinId(s, characterId),
    });
  }, []);

  /** デイリー：今日のシード・ゴール、新人社員で固定。 */
  const startDaily = useCallback(
    (prevRunId = 0) => {
      const s0 = saveRef.current;
      if (!s0) return;
      const key = dailyKey();
      const s = rollDaily(s0, key);
      if (s !== s0) update(s);
      setScreen({
        name: 'game',
        runId: prevRunId + 1,
        seedData: dailySeedData(key),
        characterId: DAILY_CHARACTER_ID,
        skinId: selectedSkinId(s, DAILY_CHARACTER_ID),
      });
    },
    [update],
  );

  const home = useCallback(() => setScreen({ name: 'home' }), []);

  // Android の戻るボタン：サブ画面ではホーム（または前の画面）へ。ホームではアプリを終える（標準の動き）。
  // ゲーム中は GameScreen が一時停止に使う
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      switch (screen.name) {
        case 'home':
        case 'game':
          return false;
        case 'privacy':
          setScreen({ name: 'settings' });
          return true;
        case 'ranking':
          setScreen(screen.back);
          return true;
        default:
          setScreen({ name: 'home' });
          return true;
      }
    });
    return () => sub.remove();
  }, [screen]);

  const run = screen.name === 'game' || screen.name === 'result' ? screen : null;
  const onFinish = useCallback(
    (result: RunResult) => {
      const s = saveRef.current;
      if (!s || !run) return;
      // ゲームオーバーでも、取得済みのコイン・経験値・図鑑・実績の進行は保存する
      const { save: next, reward } = applyRunResult(rollDaily(s, dailyKey()), result);
      // ランキング用に送信待ちへ入れてから保存（通信できなくても記録は失わない）
      let clientRunId: string | null = null;
      let toSave = next;
      if (api) {
        const q = enqueueRun(next, result, run.seedData.mode === 'daily' ? dailyKey() : null, APP_VERSION);
        toSave = q.save;
        clientRunId = q.clientRunId;
        setSendStatus((prev) => ({ ...prev, [q.clientRunId]: 'sending' }));
      }
      update(toSave);
      setScreen({ name: 'result', result, reward, clientRunId, runId: run.runId, seedData: run.seedData, characterId: run.characterId, skinId: run.skinId });
      if (api) setTimeout(() => flush(), 0);
    },
    [run, update, api, flush],
  );

  const openRanking = useCallback((selection: RankingSelection, back: Screen) => setScreen({ name: 'ranking', selection, back }), []);

  const retry = useCallback(() => {
    if (!run) return;
    if (run.seedData.mode === 'daily') startDaily(run.runId);
    else startNormal(run.runId);
  }, [run, startDaily, startNormal]);

  return (
    <SafeAreaProvider>
      <StatusBar hidden={screen.name === 'game'} style="light" />
      <View style={styles.outer}>
        <View style={[styles.frame, { width: frameWidth }]}>
          {!save ? (
            <View style={styles.loading}>
              <ActivityIndicator color="#fff" />
            </View>
          ) : (
            <>
              {screen.name === 'home' && (
                <HomeScreen
                  save={save}
                  today={today}
                  loadStatus={loadStatus}
                  onPlay={() => startNormal(0)}
                  onDaily={() => startDaily(0)}
                  onCharacters={() => setScreen({ name: 'characters' })}
                  onCollection={() => setScreen({ name: 'collection' })}
                  onRanking={api ? () => openRanking(DEFAULT_SELECTION, { name: 'home' }) : null}
                  onSettings={() => setScreen({ name: 'settings' })}
                  onStory={() => setScreen({ name: 'story' })}
                />
              )}
              {screen.name === 'story' && <StoryScreen soundOn={save.settings.sound} onDone={home} onPlay={() => startNormal(0)} />}
              {screen.name === 'settings' && (
                <SettingsScreen
                  save={save}
                  onChange={updateWithSettings}
                  onPrivacy={() => setScreen({ name: 'privacy' })}
                  onDeleteOnlineData={api ? deleteOnlineData : null}
                  onBack={home}
                />
              )}
              {screen.name === 'privacy' && <PrivacyScreen onBack={() => setScreen({ name: 'settings' })} />}
              {screen.name === 'ranking' && api && (
                <RankingScreen save={save} api={api} initial={screen.selection} onSaveChange={update} onBack={() => setScreen(screen.back)} />
              )}
              {screen.name === 'characters' && <CharacterScreen save={save} onChange={update} onBack={home} />}
              {screen.name === 'collection' && <CollectionScreen save={save} onChange={update} onBack={home} />}
              {screen.name === 'game' && (
                <GameScreen
                  key={screen.runId}
                  seedData={screen.seedData}
                  characterId={screen.characterId}
                  skinId={screen.skinId}
                  sensitivity={save.settings.sensitivity}
                  showFps={save.settings.showFps}
                  onToggleSound={toggleSound}
                  showHint={save.stats.plays === 0}
                  onFinish={onFinish}
                  onRetry={retry}
                  onHome={home}
                />
              )}
              {screen.name === 'result' && (
                <ResultScreen
                  result={screen.result}
                  reward={screen.reward}
                  online={screen.clientRunId ? (sendStatus[screen.clientRunId] ?? 'sending') : null}
                  onRetry={retry}
                  onHome={home}
                  onRanking={
                    api
                      ? () =>
                          openRanking(
                            {
                              ...DEFAULT_SELECTION,
                              kind: screen.result.mode === 'daily' ? 'daily' : 'fastest',
                              goal: screen.result.goalType as GoalId,
                            },
                            screen,
                          )
                      : null
                  }
                />
              )}
            </>
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: '#0b1222', alignItems: 'center' },
  frame: { flex: 1, backgroundColor: THEME.bg, overflow: 'hidden' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

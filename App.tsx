import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initSound } from './src/audio/sound';
import type { GoalId } from './src/data/types';
import { newSeed, pickGoal } from './src/game/goalPicker';
import type { RunResult } from './src/game/result';
import { playCount, recordRun, type RecordUpdate } from './src/save/sessionRecords';
import { GameScreen } from './src/screens/GameScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { GENERATOR_VERSION, type StageSeedData } from './src/stage/types';
import { THEME } from './src/ui/theme';

type Screen =
  | { name: 'home' }
  | { name: 'game'; runId: number; seedData: StageSeedData }
  | { name: 'result'; result: RunResult; record: RecordUpdate; runId: number };

/** 縦長の比率（パソコンのブラウザで横に広がりすぎないようにする）。 */
const MAX_ASPECT = 0.62;

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const goalHistory = useRef<GoalId[]>([]);
  const { width, height } = useWindowDimensions();
  const frameWidth = Math.min(width, height * MAX_ASPECT);

  useEffect(() => {
    initSound();
  }, []);

  /** 新しいプレイ：毎回、新しいシードとゴールを決める（同じゴールは続きにくい）。 */
  const start = useCallback((prevRunId = 0) => {
    const goalId = pickGoal(goalHistory.current, Math.random);
    goalHistory.current = [...goalHistory.current.slice(-4), goalId];
    const seedData: StageSeedData = { seed: newSeed(Math.random), generatorVersion: GENERATOR_VERSION, goalId, mode: 'normal' };
    setScreen({ name: 'game', runId: prevRunId + 1, seedData });
  }, []);
  const home = useCallback(() => setScreen({ name: 'home' }), []);

  const runId = screen.name === 'home' ? 0 : screen.runId;
  const onFinish = useCallback(
    (result: RunResult) => setScreen({ name: 'result', result, record: recordRun(result), runId }),
    [runId],
  );

  return (
    <SafeAreaProvider>
      <StatusBar hidden={screen.name === 'game'} style="light" />
      <View style={styles.outer}>
        <View style={[styles.frame, { width: frameWidth }]}>
          {screen.name === 'home' && <HomeScreen onPlay={() => start(0)} />}
          {screen.name === 'game' && (
            <GameScreen
              key={screen.runId}
              seedData={screen.seedData}
              showHint={playCount() === 0}
              onFinish={onFinish}
              onRetry={() => start(screen.runId)}
              onHome={home}
            />
          )}
          {screen.name === 'result' && (
            <ResultScreen
              result={screen.result}
              record={screen.record}
              onRetry={() => start(screen.runId)}
              onHome={home}
            />
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: '#0b1222', alignItems: 'center' },
  frame: { flex: 1, backgroundColor: THEME.bg, overflow: 'hidden' },
});

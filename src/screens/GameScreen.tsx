import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { vibrateForEvents } from '../audio/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playForEvents, isSoundEnabled, playSound } from '../audio/sound';
import { CHARACTERS } from '../data/characters';
import { skinById, defaultSkinFor } from '../data/skins';
import { FIXED_DT, WORLD_WIDTH, worldHeightFor } from '../game/config';
import type { RunResult } from '../game/result';
import { formatTime } from '../game/result';
import type { GameState } from '../game/types';
import { GameWorld } from '../game/world';
import type { StageSeedData } from '../stage/types';
import { InputLayer } from '../input/InputLayer';
import { TouchInput } from '../input/TouchInput';
import { drawWorld, type PlayerLook } from '../render/draw';
import { Effects } from '../render/effects';
import { GameView, type GameViewHandle } from '../render/GameView';
import { ReactionOverlay } from '../render/ReactionOverlay';
import { ReactionDirector, type ActiveReaction } from '../reaction/director';
import { BigButton } from '../ui/BigButton';
import { THEME } from '../ui/theme';

interface Props {
  /** このプレイのシードとゴール。 */
  seedData: StageSeedData;
  characterId: string;
  skinId: string;
  /** 左右操作の感度（設定）。 */
  sensitivity: number;
  /** フレームレートを表示する（設定）。 */
  showFps: boolean;
  onToggleSound: () => void;
  /** 初回プレイだけ操作ヒントを長めに出す。 */
  showHint: boolean;
  onFinish: (result: RunResult) => void;
  onRetry: () => void;
  onHome: () => void;
}

interface Hud {
  time: string;
  hp: number;
  maxHp: number;
  progress: number;
  state: GameState;
  hint: boolean;
  overtime: number;
  forced: boolean;
  notice: { title: string; body: string; tone: 'info' | 'warn' | 'good' } | null;
  bossHp: number | null;
  abilityReady: boolean;
  abilityActive: boolean;
  abilityPaused: boolean;
  abilityCooldown: number;
  shield: boolean;
  power: boolean;
  parachute: boolean;
}

/** 終了してからリザルトへ移るまでの余韻（秒）。 */
const FINISH_DELAY = 1.1;
/** 1フレームで進めるステップの上限（処理落ち時に追いつこうとして固まらないように）。 */
const MAX_STEPS_PER_FRAME = 5;
const ATTACK_RADIUS = 44;
const ATTACK_HIT_RADIUS = 64;
const ABILITY_RADIUS = 32;
const ABILITY_HIT_RADIUS = 44;

/** 特殊能力ボタンの表示名。 */
const ABILITY_LABEL: Record<string, string> = {
  paidLeave: '有給\n休暇',
  paperSort: '書類\n整理',
  nemawashi: '根回し',
  dash: '退社\nダッシュ',
};

export function GameScreen({ seedData, characterId, skinId, sensitivity, showFps, onToggleSound, showHint, onFinish, onRetry, onHome }: Props) {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [firing, setFiring] = useState(false);
  const [sound, setSound] = useState(isSoundEnabled());
  const [fps, setFps] = useState<string>('');
  const worldRef = useRef<GameWorld | null>(null);
  const viewRef = useRef<GameViewHandle>(null);
  const input = useMemo(() => new TouchInput(), []);
  const fx = useMemo(() => new Effects(), []);
  const director = useMemo(() => new ReactionDirector(), []);
  const [reaction, setReaction] = useState<ActiveReaction | null>(null);
  const finishedRef = useRef(false);
  const look = useMemo<PlayerLook>(() => {
    const skin = skinById(skinId) ?? defaultSkinFor(characterId);
    return { characterId, ...skin.colors };
  }, [characterId, skinId]);
  const abilityId = CHARACTERS[characterId]?.abilityId ?? 'paidLeave';

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setSize({ w: width, h: height });
  };

  // ワールドは最初のレイアウトで1回だけ作る（再挑戦は画面ごと作り直す）
  if (size && !worldRef.current) {
    worldRef.current = new GameWorld({ viewWidth: size.w, viewHeight: size.h, seedData, characterId });
  }
  const world = worldRef.current;

  // 画面サイズからの表示倍率と配置
  const layout = useMemo(() => {
    if (!size) return null;
    const worldH = world?.height ?? worldHeightFor(size.w, size.h);
    const scale = Math.min(size.w / WORLD_WIDTH, size.h / worldH);
    const w = WORLD_WIDTH * scale;
    const h = worldH * scale;
    return { scale, w, h, left: (size.w - w) / 2, top: (size.h - h) / 2 };
  }, [size, world]);

  const attackCenter = useMemo(() => {
    if (!size) return { cx: -999, cy: -999 };
    return { cx: size.w - insets.right - 76, cy: size.h - Math.max(insets.bottom, 12) - 78 };
  }, [size, insets]);
  // 特殊能力ボタンは攻撃ボタンの左下（右下にまとめる。GAME_SPEC 4.3）
  const abilityCenter = useMemo(
    () => ({ cx: attackCenter.cx - 98, cy: attackCenter.cy + 22 }),
    [attackCenter],
  );

  useEffect(() => {
    input.sensitivity = sensitivity;
  }, [input, sensitivity]);

  useEffect(() => {
    if (!layout) return;
    input.worldPerPixel = 1 / layout.scale;
    input.attackZone = { ...attackCenter, r: ATTACK_HIT_RADIUS };
    input.abilityZone = { ...abilityCenter, r: ABILITY_HIT_RADIUS };
  }, [layout, attackCenter, abilityCenter, input]);

  useEffect(() => {
    input.onFireChange = setFiring;
    return () => {
      input.onFireChange = null;
    };
  }, [input]);

  const pause = useCallback(() => {
    const w = worldRef.current;
    if (w && w.pause()) {
      input.reset();
      setHud((h) => (h ? { ...h, state: 'Paused' } : h));
    }
  }, [input]);

  const resume = useCallback(() => {
    const w = worldRef.current;
    if (w && w.resume()) setHud((h) => (h ? { ...h, state: w.state } : h));
  }, []);

  // アプリが裏に回ったら自動で一時停止する
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') pause();
    });
    return () => sub.remove();
  }, [pause]);

  // Android の戻るボタン：プレイ中は一時停止／一時停止中は再開（アプリを終了しない）
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const w = worldRef.current;
      if (!w || w.fsm.isEnded) return true;
      if (w.state === 'Paused') resume();
      else pause();
      return true;
    });
    return () => sub.remove();
  }, [pause, resume]);

  // ブラウザ：Esc / P で一時停止・再開
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' && e.code !== 'KeyP') return;
      const w = worldRef.current;
      if (!w) return;
      if (w.state === 'Paused') resume();
      else pause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pause, resume]);

  // ゲームループ：固定時間ステップでロジックを進め、毎フレーム描く
  useEffect(() => {
    if (!world || !layout) return;
    let raf = 0;
    let last = -1;
    let acc = 0;
    let clock = 0;
    let hudTimer = 0;
    let endTimer = 0;
    let lastHudKey = '';
    let fpsFrames = 0;
    let fpsTime = 0;
    let worst = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const rawDt = last < 0 ? 0 : (now - last) / 1000;
      const dt = Math.min(0.1, rawDt);
      last = now;
      if (showFps) {
        // 実機での確認用：1秒ごとに平均フレームレートと、いちばん長かったフレームの時間を表示
        fpsFrames++;
        fpsTime += rawDt;
        worst = Math.max(worst, rawDt);
        if (fpsTime >= 1) {
          setFps(`${Math.round(fpsFrames / fpsTime)} fps / 最長 ${Math.round(worst * 1000)} ms`);
          fpsFrames = 0;
          fpsTime = 0;
          worst = 0;
        }
      }
      const paused = world.state === 'Paused';

      if (!paused) {
        director.update(dt);
        if (director.freezeLeft > 0) {
          // リアクション演出で一時的に止めている（入力は捨てる。止まっている間に溜まった操作で飛ばないように）
          input.consume();
          acc = 0;
        } else {
          acc += dt;
        }
        let steps = 0;
        while (acc >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
          world.step(FIXED_DT, input.consume());
          fx.handle(world.events);
          playForEvents(world.events);
          vibrateForEvents(world.events);
          const started = director.handle(world.events, {
            oniOnScreen: world.enemies.items.some((e) => e.alive && e.data.id === 'oniBoss'),
          });
          if (started) {
            if (started.def.sound) playSound(started.def.sound);
            fx.shake = Math.max(fx.shake, started.def.shake);
            setReaction(started);
          }
          acc -= FIXED_DT;
          steps++;
          if (director.freezeLeft > 0) {
            acc = 0;
            break;
          }
        }
        if (steps === MAX_STEPS_PER_FRAME) acc = 0;
        fx.update(dt);
        clock += dt;
      }

      viewRef.current?.render((p) => drawWorld(p, world, fx, clock, look));

      // HUD は 10 回/秒だけ更新する（React の再描画を減らす）
      hudTimer -= dt;
      if (hudTimer <= 0) {
        hudTimer = 0.1;
        const n = world.notice;
        const ab = world.ability;
        const next: Hud = {
          time: formatTime(world.elapsed),
          hp: world.health.hp,
          maxHp: world.health.maxHp,
          progress: Math.round(world.progress * 100) / 100,
          state: world.state,
          hint: showHint && world.state === 'Playing' && world.elapsed < 4,
          overtime: Math.round(world.overtime.value),
          forced: world.overtime.forced,
          notice: n ? { title: n.title, body: n.body, tone: n.tone } : null,
          bossHp: world.boss && world.boss.phase !== 'enter' ? Math.round((world.boss.hp / world.boss.maxHp) * 100) / 100 : null,
          abilityReady: ab.isReady,
          abilityActive: ab.isActive,
          abilityPaused: ab.paused,
          abilityCooldown: Math.ceil(ab.cooldownLeft),
          shield: world.health.shield,
          power: world.powerLeft > 0,
          parachute: world.goal.id === 'window' && world.goal.hasParachute,
        };
        const key = JSON.stringify(next);
        if (key !== lastHudKey) {
          lastHudKey = key;
          setHud(next);
        }
      }

      if (world.fsm.isEnded && !finishedRef.current) {
        endTimer += dt;
        if (endTimer >= FINISH_DELAY && world.result) {
          finishedRef.current = true;
          input.reset();
          onFinish({ ...world.result, reactionsSeen: [...director.seenRare] });
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [world, layout, input, fx, director, onFinish, showHint, look, showFps]);

  const paused = hud?.state === 'Paused';
  const ended = hud?.state === 'Cleared' || hud?.state === 'GameOver';

  return (
    <View style={styles.root} onLayout={onLayout}>
      {layout && (
        <View style={{ position: 'absolute', left: layout.left, top: layout.top }}>
          <GameView ref={viewRef} width={layout.w} height={layout.h} scale={layout.scale} />
        </View>
      )}

      <InputLayer input={input} />

      {/* リアクション演出（タッチは通す。HUD とボタンはこの上に出す） */}
      {size && (
        <ReactionOverlay
          reaction={reaction}
          width={size.w}
          height={size.h}
          insetTop={insets.top + 70}
          insetBottom={Math.max(insets.bottom, 12) + 40}
        />
      )}

      {/* ここから下は表示だけ（タッチは下の入力レイヤーへ通す） */}
      {hud && (
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8 }]}>
          <View pointerEvents="box-none" style={[styles.hudRow, { paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
            <View pointerEvents="none" style={styles.hudBox}>
              <Text style={styles.hudTime} testID="hud-time">
                {hud.time}
              </Text>
            </View>
            <View pointerEvents="none" style={styles.progressOuter}>
              <View style={[styles.progressInner, { width: `${hud.progress * 100}%` }]} />
              <Text style={styles.progressLabel}>出口</Text>
            </View>
            <View pointerEvents="box-none" style={styles.hudRight}>
              <View pointerEvents="none" style={[styles.hudBox, styles.hpBox]} testID="hud-hp">
                {Array.from({ length: hud.maxHp }, (_, i) => (
                  <Text key={i} style={[styles.heart, i >= hud.hp && styles.heartEmpty]}>
                    ♥
                  </Text>
                ))}
              </View>
              <Pressable
                testID="pause-button"
                accessibilityRole="button"
                accessibilityLabel="一時停止"
                onPress={pause}
                disabled={ended}
                hitSlop={10}
                style={styles.pauseButton}
              >
                <View style={styles.pauseBar} />
                <View style={styles.pauseBar} />
              </Pressable>
            </View>
          </View>

          <View pointerEvents="none" style={[styles.subRow, { paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
            <View style={[styles.gaugeBox, hud.forced && styles.gaugeBoxForced]} testID="hud-overtime">
              <Text style={styles.gaugeLabel}>{hud.forced ? '強制残業！' : '残業'}</Text>
              <View style={styles.gaugeOuter}>
                <View
                  style={[
                    styles.gaugeInner,
                    { width: `${hud.overtime}%`, backgroundColor: hud.overtime >= 80 || hud.forced ? THEME.primary : THEME.accent },
                  ]}
                />
              </View>
            </View>
            <View style={styles.chips}>
              {hud.shield && <Text style={[styles.chip, { backgroundColor: '#0284c7' }]}>盾</Text>}
              {hud.power && <Text style={[styles.chip, { backgroundColor: '#ea580c' }]}>攻↑</Text>}
              {hud.parachute && <Text style={[styles.chip, { backgroundColor: '#e11d48' }]}>パラ</Text>}
            </View>
          </View>

          {showFps && fps !== '' && (
            <Text pointerEvents="none" style={[styles.fps, { marginLeft: insets.left + 12 }]} testID="hud-fps">
              {fps}
            </Text>
          )}

          {hud.bossHp !== null && (
            <View pointerEvents="none" style={[styles.bossBar, { marginLeft: insets.left + 12, marginRight: insets.right + 12 }]} testID="hud-boss">
              <Text style={styles.bossLabel}>巨大社長</Text>
              <View style={styles.bossOuter}>
                <View style={[styles.bossInner, { width: `${hud.bossHp * 100}%` }]} />
              </View>
            </View>
          )}

          {hud.notice && hud.state !== 'Paused' && (
            <View
              pointerEvents="none"
              testID="hud-notice"
              style={[
                styles.notice,
                hud.notice.tone === 'warn' && styles.noticeWarn,
                hud.notice.tone === 'good' && styles.noticeGood,
              ]}
            >
              <Text style={styles.noticeTitle}>{hud.notice.title}</Text>
              {hud.notice.body !== '' && <Text style={styles.noticeBody}>{hud.notice.body}</Text>}
            </View>
          )}

          {hud.state === 'Ready' && (
            <View pointerEvents="none" style={styles.center}>
              <Text style={styles.readyText}>出社！</Text>
            </View>
          )}

          {hud.hint && hud.state !== 'Paused' && (
            <View pointerEvents="none" style={[styles.hint, { bottom: Math.max(insets.bottom, 12) + 150 }]}>
              <Text style={styles.hintText}>ドラッグで移動　／　右下：書類投げ（長押し）・特殊能力</Text>
              {Platform.OS === 'web' && <Text style={styles.hintSub}>キーボード：← → 移動　Space 攻撃　Shift 特殊能力　Esc 一時停止</Text>}
            </View>
          )}
        </View>
      )}

      {/* 攻撃ボタン（見た目だけ。押した判定は入力レイヤーが行う） */}
      {size && !ended && (
        <View
          pointerEvents="none"
          testID="attack-button"
          style={[
            styles.attack,
            {
              left: attackCenter.cx - ATTACK_RADIUS,
              top: attackCenter.cy - ATTACK_RADIUS,
            },
            firing && styles.attackPressed,
          ]}
        >
          <Text style={styles.attackLabel}>書類{'\n'}投げ</Text>
        </View>
      )}
      {size && hud && !ended && (
        <View
          pointerEvents="none"
          testID="ability-button"
          style={[
            styles.ability,
            { left: abilityCenter.cx - ABILITY_RADIUS, top: abilityCenter.cy - ABILITY_RADIUS },
            hud.abilityReady && styles.abilityReady,
            hud.abilityActive && styles.abilityActive,
          ]}
        >
          {hud.abilityActive ? (
            <Text style={styles.abilityLabel}>発動中</Text>
          ) : hud.abilityReady ? (
            <Text style={styles.abilityLabel}>{ABILITY_LABEL[abilityId]}</Text>
          ) : (
            <>
              <Text style={styles.abilityCooldown}>{hud.abilityCooldown}</Text>
              <Text style={styles.abilitySub}>{hud.abilityPaused ? '却下中' : '秒'}</Text>
            </>
          )}
        </View>
      )}

      {paused && (
        <View style={styles.overlay} testID="pause-menu">
          <View style={styles.pausePanel}>
            <Text style={styles.pauseTitle}>一時停止中</Text>
            <Text style={styles.pauseSub}>（休憩は大事）</Text>
            <BigButton label="再開する" onPress={resume} testID="resume-button" />
            <BigButton label="やり直す" variant="secondary" onPress={onRetry} />
            <BigButton
              label={sound ? 'サウンド：オン' : 'サウンド：オフ'}
              variant="secondary"
              onPress={() => {
                onToggleSound();
                setSound(!sound);
              }}
            />
            <BigButton label="ホームへ戻る" variant="secondary" onPress={onHome} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bgDeep, overflow: 'hidden' },
  hudRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hudBox: {
    backgroundColor: 'rgba(20,28,48,0.78)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hudTime: { color: '#fff', fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'], minWidth: 74 },
  progressOuter: {
    flex: 1,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(20,28,48,0.55)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  progressInner: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: THEME.clear },
  progressLabel: { position: 'absolute', right: 6, color: '#fff', fontSize: 9, fontWeight: '800' },
  hudRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hpBox: { flexDirection: 'row', gap: 2 },
  heart: { color: '#ff5a4f', fontSize: 18, fontWeight: '900' },
  heartEmpty: { color: 'rgba(255,255,255,0.25)' },
  pauseButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(20,28,48,0.78)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  pauseBar: { width: 5, height: 16, borderRadius: 2, backgroundColor: '#fff' },
  fps: { color: '#a3e635', fontSize: 11, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  gaugeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(20,28,48,0.78)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    width: '52%',
  },
  gaugeBoxForced: { backgroundColor: 'rgba(185,28,28,0.9)' },
  gaugeLabel: { color: '#fff', fontSize: 11, fontWeight: '800' },
  gaugeOuter: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  gaugeInner: { height: '100%' },
  chips: { flexDirection: 'row', gap: 4 },
  chip: { color: '#fff', fontSize: 11, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  bossBar: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  bossLabel: { color: '#fff', fontWeight: '900', fontSize: 12, textShadowColor: '#000', textShadowRadius: 3 },
  bossOuter: { flex: 1, height: 12, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden', borderWidth: 1, borderColor: '#fff' },
  bossInner: { height: '100%', backgroundColor: '#dc2626' },
  notice: {
    alignSelf: 'center',
    marginTop: 10,
    maxWidth: '92%',
    backgroundColor: 'rgba(20,28,48,0.88)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  noticeWarn: { backgroundColor: 'rgba(185,28,28,0.92)' },
  noticeGood: { backgroundColor: 'rgba(22,101,52,0.92)' },
  noticeTitle: { color: '#fff', fontWeight: '900', fontSize: 18 },
  noticeBody: { color: '#f1f5f9', fontWeight: '700', fontSize: 13, marginTop: 2, textAlign: 'center' },
  ability: {
    position: 'absolute',
    width: ABILITY_RADIUS * 2,
    height: ABILITY_RADIUS * 2,
    borderRadius: ABILITY_RADIUS,
    backgroundColor: 'rgba(71,85,105,0.85)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  abilityReady: { backgroundColor: 'rgba(22,163,74,0.92)', borderColor: '#fff' },
  abilityActive: { backgroundColor: 'rgba(134,239,172,0.95)', borderColor: '#fff' },
  abilityLabel: { color: '#fff', fontWeight: '900', fontSize: 12, textAlign: 'center', lineHeight: 14 },
  abilityCooldown: { color: '#fff', fontWeight: '900', fontSize: 18, lineHeight: 20 },
  abilitySub: { color: '#e2e8f0', fontWeight: '700', fontSize: 9 },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  readyText: {
    fontSize: 56,
    fontWeight: '900',
    color: THEME.primary,
    textShadowColor: '#fff',
    textShadowRadius: 6,
  },
  readySub: { marginTop: 6, fontSize: 16, fontWeight: '800', color: THEME.text },
  hint: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(20,28,48,0.8)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  hintText: { color: '#fff', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  hintSub: { color: '#cbd5e1', fontSize: 11, marginTop: 2, textAlign: 'center' },
  attack: {
    position: 'absolute',
    width: ATTACK_RADIUS * 2,
    height: ATTACK_RADIUS * 2,
    borderRadius: ATTACK_RADIUS,
    backgroundColor: 'rgba(226,70,59,0.88)',
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attackPressed: { backgroundColor: 'rgba(184,50,42,0.95)', transform: [{ scale: 0.93 }] },
  attackLabel: { color: '#fff', fontWeight: '900', fontSize: 15, textAlign: 'center', lineHeight: 18 },
  overlay: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    backgroundColor: 'rgba(10,14,25,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  pausePanel: { width: '100%', maxWidth: 320, backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 12 },
  pauseTitle: { fontSize: 24, fontWeight: '900', textAlign: 'center', color: THEME.text },
  pauseSub: { fontSize: 13, textAlign: 'center', color: THEME.textSub, marginTop: -8, marginBottom: 4 },
});

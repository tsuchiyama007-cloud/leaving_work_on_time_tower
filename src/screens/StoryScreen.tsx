import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STORY_AUDIO, TUTORIAL_BGM, TUTORIAL_VOICE, startTrack, stopTrack, trackTime } from '../audio/story';
import { TUTORIAL, type TutorialPage } from '../data/tutorial';
import { ART } from '../generated/artManifest';
import TIMELINE from '../generated/storyTimeline.json';
import { HeroFigure } from '../ui/HeroFigure';
import { SpritePreview } from '../ui/SpritePreview';
import { THEME } from '../ui/theme';

/**
 * 「あらすじ＆チュートリアル」。
 * 1. あらすじ：無駄に壮大な BGM とナレーションで、リアルでシュールなイメージ図を約 30 秒（スキップできる）
 * 2. チュートリアル：操作・敵・障害物・アイテム・ゴールの紹介（スキップできる）。
 *    後ろでリアルな背景と人物が動き、ナレーターは関係のないことを壮大に語るので、あまり頭に入ってこない
 */
interface Props {
  soundOn: boolean;
  /** ホームへ戻る。 */
  onDone: () => void;
  /** そのまま出社する（ゲーム開始）。 */
  onPlay: () => void;
}

type Slide = (typeof TIMELINE.story)[number];

export function StoryScreen({ soundOn, onDone, onPlay }: Props) {
  const [phase, setPhase] = useState<'story' | 'tutorial'>('story');
  return phase === 'story' ? (
    <StoryMovie soundOn={soundOn} onEnd={() => setPhase('tutorial')} />
  ) : (
    <Tutorial soundOn={soundOn} onDone={onDone} onPlay={onPlay} />
  );
}

/** この画面の大きさ（パソコンでは縦長の枠の中に出るので、窓の大きさではなく実際の大きさを使う）。 */
function useFrameSize(): [{ W: number; H: number }, (e: LayoutChangeEvent) => void] {
  const win = useWindowDimensions();
  const [size, setSize] = useState({ W: Math.min(win.width, win.height * 0.6), H: win.height });
  return [size, (e) => setSize({ W: e.nativeEvent.layout.width, H: e.nativeEvent.layout.height })];
}

/** 経過時間（秒）を毎フレーム返す。音が鳴っていれば音の再生位置に合わせる。 */
function useClock(follow: () => number | null): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = -1;
    const start = Date.now();
    const loop = () => {
      const local = (Date.now() - start) / 1000;
      const audio = follow();
      // 音の位置を優先する。止まっている・遅れて始まったときは、手元の時計で進める
      const now = audio !== null && Math.abs(audio - local) < 1.5 ? audio : local;
      if (Math.abs(now - last) > 1 / 40) {
        last = now;
        setT(now);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return t;
}

// ================================================================== あらすじ

function StoryMovie({ soundOn, onEnd }: { soundOn: boolean; onEnd: () => void }) {
  const [{ W, H }, onLayout] = useFrameSize();
  const insets = useSafeAreaInsets();
  // 音は画面を開いたときに1回だけ作る（描き直しのたびに作ると何重にも鳴る）
  const player = useRef<ReturnType<typeof startTrack>>(null);
  const ended = useRef(false);
  useEffect(() => {
    if (soundOn) player.current = startTrack(STORY_AUDIO);
    return () => {
      stopTrack(player.current);
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const t = useClock(() => trackTime(player.current));
  const finish = () => {
    if (ended.current) return;
    ended.current = true;
    stopTrack(player.current);
    player.current = null;
    onEnd();
  };
  useEffect(() => {
    if (t >= TIMELINE.storyDuration) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  const slide = TIMELINE.story.find((s) => t >= s.start && t < s.end) ?? (t < TIMELINE.story[0].start ? null : TIMELINE.story[TIMELINE.story.length - 1]);
  const p = slide ? Math.min(1, Math.max(0, (t - slide.start) / (slide.end - slide.start))) : 0;
  const lt = slide ? t - slide.start : 0;
  const bar = Math.round(H * 0.08);
  // 場面の変わり目は黒からふわっと出す
  const fadeIn = slide ? Math.min(1, lt / 0.35) : 0;

  return (
    <View style={styles.black} testID="story-screen" onLayout={onLayout}>
      <View style={[StyleSheet.absoluteFill, { opacity: fadeIn }]}>{slide && <Scene id={slide.id} p={p} lt={lt} W={W} H={H} />}</View>
      {/* 映画のような上下の黒帯 */}
      <View style={[styles.letterbox, { top: 0, height: bar + insets.top * 0.5 }]} />
      <View style={[styles.letterbox, { bottom: 0, height: bar + insets.bottom * 0.5 }]} />
      {slide && !(slide.id === 'resolve' && ART['Effects/Background/hero_resolve']) && (
        <View style={[styles.subtitleRow, { bottom: bar + insets.bottom * 0.5 + 14 }]} pointerEvents="none">
          <Text style={[styles.subtitle, slide.voice === 'hero' && styles.subtitleHero, { opacity: Math.min(1, lt / 0.25) }]} testID="story-subtitle">
            {slide.text}
          </Text>
        </View>
      )}
      <Pressable onPress={finish} style={[styles.skip, { top: insets.top + 10 }]} testID="story-skip" accessibilityLabel="あらすじをスキップ">
        <Text style={styles.skipText}>スキップ ▶▶</Text>
      </Pressable>
    </View>
  );
}

/** 背景画像を画面いっぱいに（縦横比を保って、はみ出す分は切る）。 */
function Cover({ img, W, H, scale = 1, dy = 0, opacity = 1 }: { img: string; W: number; H: number; scale?: number; dy?: number; opacity?: number }) {
  const a = ART[img];
  if (!a) return null;
  const s = Math.max(W / a.w, H / a.h) * scale;
  const w = a.w * s;
  const h = a.h * s;
  return <Image source={a.source} style={{ position: 'absolute', width: w, height: h, left: (W - w) / 2, top: (H - h) / 2 + dy, opacity }} />;
}

/** 素材を置く（幅を指定。中心の位置）。 */
function Art({ img, cx, cy, w, opacity = 1, rotate = 0, flip = false }: { img: string; cx: number; cy: number; w: number; opacity?: number; rotate?: number; flip?: boolean }) {
  const a = ART[img];
  if (!a) return null;
  const h = (w * a.h) / a.w;
  return (
    <Image
      source={a.source}
      style={{ position: 'absolute', width: w, height: h, left: cx - w / 2, top: cy - h / 2, opacity, transform: [{ rotate: `${rotate}deg` }, { scaleX: flip ? -1 : 1 }] }}
    />
  );
}

function Burst({ W, H, t, cy, size, opacity = 1 }: { W: number; H: number; t: number; cy: number; size: number; opacity?: number }) {
  const a = ART['Effects/Impact/impact_burst'];
  if (!a) return null;
  return (
    <Image
      source={a.source}
      style={{ position: 'absolute', width: size, height: size, left: W / 2 - size / 2, top: cy - size / 2, opacity, transform: [{ rotate: `${t * 12}deg` }] }}
    />
  );
}

const shake = (lt: number, amp: number) => (lt < 0.6 ? Math.sin(lt * 70) * amp * (1 - lt / 0.6) : 0);

function Scene({ id, p, lt, W, H }: { id: Slide['id']; p: number; lt: number; W: number; H: number }) {
  const ease = 1 - (1 - p) * (1 - p);
  switch (id) {
    case 'shout': {
      const punch = lt < 0.25 ? 2.2 - (lt / 0.25) * 1.2 : 1;
      return (
        <View style={StyleSheet.absoluteFill}>
          <Art img="Characters/Boss/boss_angry" cx={W / 2 + shake(lt, 10)} cy={H * 0.45} w={W * 1.15} opacity={0.22} />
          <View style={[styles.centerText, { transform: [{ translateX: shake(lt, 14) }, { scale: punch }] }]}>
            <Text style={styles.shout}>定時だ！{'\n'}帰らせろ！！</Text>
          </View>
        </View>
      );
    }
    case 'company':
      return (
        <View style={StyleSheet.absoluteFill}>
          <Cover img="Effects/Background/building_sky" W={W} H={H} scale={1.05 + ease * 0.2} dy={-ease * H * 0.04} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(40,10,0,0.25)' }]} />
          {/* 空に浮かぶ社長 */}
          <Art img="Characters/President/president_stern" cx={W / 2} cy={H * (0.24 - ease * 0.03)} w={W * 0.95} opacity={0.18 + ease * 0.4} />
          {p > 0.4 && (
            <View style={[styles.topText, { top: H * 0.52, opacity: Math.min(1, (p - 0.4) * 4) }]}>
              <Text style={styles.gold}>株式会社ブラック</Text>
            </View>
          )}
        </View>
      );
    case 'hero':
      return (
        <View style={StyleSheet.absoluteFill}>
          <Cover img="Effects/Background/office_papers" W={W} H={H} scale={1.1 + ease * 0.15} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
          {/* 巨大な目覚まし時計が、意味ありげに回る */}
          <Art img="UI/Items/alarm_clock" cx={W / 2} cy={H * 0.36} w={W * 0.95} opacity={0.4} rotate={Math.sin(lt * 1.4) * 8} />
          <View style={{ position: 'absolute', left: W / 2 - 24, top: H * 0.6 + Math.abs(Math.sin(lt * 7)) * -6 }}>
            <HeroFigure size={68} />
          </View>
        </View>
      );
    case 'resolve': {
      // 主人公の決意（利用者の素材）。文字が画像に入っているので、横が切れないよう幅に合わせて置く。
      // 余った上下は、同じ画像をぼかしたように暗く大きく敷き、集中線を重ねる
      const img = 'Effects/Background/hero_resolve';
      const a = ART[img];
      const zoom = 1 + ease * 0.03; // 右端の「！」が切れない程度に
      const w = W * zoom;
      const h = a ? (w * a.h) / a.w : W;
      return (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1a0505' }]}>
          <Cover img={img} W={W} H={H} scale={1.25} opacity={0.35} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(60,0,0,0.45)' }]} />
          <Burst W={W} H={H} t={lt * 3} cy={H * 0.48} size={Math.max(W, H) * 1.4} opacity={0.55} />
          {a ? (
            <Image
              source={a.source}
              style={{ position: 'absolute', width: w, height: h, left: (W - w) / 2 + shake(lt, 8), top: H * 0.48 - h / 2 }}
              testID="story-resolve-image"
            />
          ) : (
            <View style={{ position: 'absolute', left: W / 2 - 70 * 0.7, top: H * 0.45 - 70 }}>
              <HeroFigure size={140} />
            </View>
          )}
          {lt < 0.15 && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: 1 - lt / 0.15 }]} />}
        </View>
      );
    }
    case 'tower': {
      // ビルが縦に引き伸ばされ、どこまでも続く。カメラが上へ上へ
      const a = ART['Effects/Background/building_sky'];
      const towerH = H * 3.4;
      const y = -(towerH - H) * (1 - ease);
      return (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#f59e0b' }]}>
          {a && <Image source={a.source} resizeMode="stretch" style={{ position: 'absolute', left: -W * 0.05, width: W * 1.1, height: towerH, top: y }} />}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,20,60,0.2)' }]} />
          {p > 0.72 && (
            <View style={[styles.exitSign, { top: H * 0.2, opacity: Math.min(1, (p - 0.72) * 6) }]}>
              <Text style={styles.exitText}>🏃 出口 EXIT ↑</Text>
            </View>
          )}
          <View style={{ position: 'absolute', left: W / 2 - 12, top: H * 0.78 - y * 0.02 }}>
            <HeroFigure size={34} />
          </View>
        </View>
      );
    }
    case 'enemies': {
      const items: { img?: string; label: string }[] = [
        { img: 'Characters/Boss/boss_angry', label: '上司' },
        { img: 'Characters/Coworker/coworker_betrayal', label: '同僚' },
        { img: 'UI/Items/overtime_papers', label: '書類の山' },
        { img: 'UI/Stamps/no_leave_stamp', label: '謎の社内ルール' },
        { label: '暴走するコピー機' },
      ];
      const cols = [W * 0.27, W * 0.73];
      return (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1a0505' }]}>
          <Cover img="Effects/Background/office_papers" W={W} H={H} scale={1.2 + ease * 0.1} opacity={0.35} />
          {items.map((it, i) => {
            const at = i / items.length;
            if (p < at) return null;
            const k = Math.min(1, (p - at) * 12);
            const cx = i === 4 ? W / 2 : cols[i % 2];
            const cy = H * (0.2 + Math.floor(i / 2) * 0.2);
            const w = W * 0.4 * (1.4 - 0.4 * k);
            const a = it.img ? ART[it.img] : undefined;
            const h = a ? (w * a.h) / a.w : w * 0.45;
            return (
              <View key={it.label} style={StyleSheet.absoluteFill}>
                {it.img ? (
                  <Art img={it.img} cx={cx} cy={cy} w={w} rotate={(i % 2 ? 5 : -5) * (1 - k)} />
                ) : (
                  <View style={[styles.copier, { left: cx - w * 0.3, top: cy - w * 0.25, width: w * 0.6, height: w * 0.45 }]}>
                    <View style={styles.copierSlot} />
                    <Text style={styles.copierText}>ｶﾞｶﾞｶﾞ</Text>
                  </View>
                )}
                <Text style={[styles.tag, { left: cx - 80, top: cy + h / 2 - 4, width: 160 }]}>{it.label}</Text>
              </View>
            );
          })}
        </View>
      );
    }
    case 'goal':
      return (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#2a1300' }]}>
          <Burst W={W} H={H} t={lt * 2} cy={H * 0.4} size={Math.max(W, H) * 1.5} opacity={0.9} />
          <Art img="Characters/President/president_shout" cx={W * 0.82} cy={H * 0.2} w={W * 0.45} opacity={0.35} rotate={-8} />
          <Art img="Effects/Background/building_sky" cx={W / 2} cy={H * 0.74} w={W * 0.36} opacity={0.9} />
          <View style={[styles.topText, { top: H * 0.17, transform: [{ scale: lt < 1 ? 0.6 + 0.4 * Math.min(1, lt / 0.8) : 1 }] }]}>
            <Text style={styles.titleSmall}>今日こそ、定時で帰る。</Text>
            <Text style={[styles.title, { fontSize: Math.min(54, W * 0.14), lineHeight: Math.min(64, W * 0.17) }]}>定時退社{'\n'}タワー</Text>
          </View>
          <View style={{ position: 'absolute', left: W / 2 - 20, top: H * 0.56 - ease * H * 0.03 }}>
            <HeroFigure size={56} tilt={Math.sin(lt * 4) * 6} />
          </View>
        </View>
      );
    default:
      return null;
  }
}

// ================================================================== チュートリアル

function Tutorial({ soundOn, onDone, onPlay }: Props) {
  const [{ W, H }, onLayout] = useFrameSize();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const bgm = useRef<ReturnType<typeof startTrack>>(null);
  const voice = useRef<ReturnType<typeof startTrack>>(null);
  const t = useClock(() => null);
  const page = TUTORIAL[index];
  const narration = TIMELINE.tutorial.find((n) => n.id === page.id);

  useEffect(() => {
    if (soundOn) bgm.current = startTrack(TUTORIAL_BGM, { loop: true, volume: 0.45 });
    return () => {
      stopTrack(bgm.current);
      stopTrack(voice.current);
    };
  }, [soundOn]);
  useEffect(() => {
    stopTrack(voice.current);
    voice.current = soundOn && TUTORIAL_VOICE[page.id] ? startTrack(TUTORIAL_VOICE[page.id]) : null;
  }, [page.id, soundOn]);

  const last = index === TUTORIAL.length - 1;
  const leave = (next: () => void) => {
    stopTrack(voice.current);
    stopTrack(bgm.current);
    voice.current = null;
    bgm.current = null;
    next();
  };

  return (
    <View style={styles.black} testID="tutorial-screen" onLayout={onLayout}>
      <Backdrop page={page} t={t} W={W} H={H} />
      <View style={[styles.tutorialTop, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.chapter}>{chapterName(index)}</Text>
        <Pressable onPress={() => leave(onDone)} style={styles.skipInline} testID="tutorial-skip" accessibilityLabel="チュートリアルをスキップ">
          <Text style={styles.skipText}>スキップ ▶▶</Text>
        </Pressable>
      </View>
      {narration && (
        <Text style={styles.narration} numberOfLines={3} testID="tutorial-narration">
          {narration.text}
        </Text>
      )}
      <ScrollView style={styles.cardScroll} contentContainerStyle={styles.cardWrap}>
        <View style={styles.card} testID={`tutorial-page-${page.id}`}>
          <Text style={styles.cardTitle}>{page.title}</Text>
          <Text style={styles.cardLead}>{page.lead}</Text>
          {page.rows.map((r) => {
            const a = r.image ? ART[r.image] : undefined;
            return (
              <View key={r.name} style={styles.row}>
                {r.sprite && (
                  <View style={styles.spriteBox}>
                    <SpritePreview target={r.sprite} box={52} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{r.name}</Text>
                  <Text style={styles.rowText}>{r.text}</Text>
                </View>
                {a && <Image source={a.source} style={{ width: (40 * a.w) / a.h, height: 40, borderRadius: 6 }} />}
              </View>
            );
          })}
        </View>
      </ScrollView>
      <View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        {last ? (
          <>
            <Pressable onPress={() => leave(onDone)} style={[styles.navButton, styles.navGhost]} testID="tutorial-home">
              <Text style={styles.navGhostText}>ホームへ</Text>
            </Pressable>
            <Pressable onPress={() => leave(onPlay)} style={[styles.navButton, styles.navPlay]} testID="tutorial-play">
              <Text style={styles.navText}>出社する！</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              onPress={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              style={[styles.navButton, styles.navGhost, index === 0 && { opacity: 0.35 }]}
              testID="tutorial-prev"
            >
              <Text style={styles.navGhostText}>◀ 前へ</Text>
            </Pressable>
            <Text style={styles.pageNo}>
              {index + 1} / {TUTORIAL.length}
            </Text>
            <Pressable onPress={() => setIndex((i) => i + 1)} style={[styles.navButton, styles.navPlay]} testID="tutorial-next">
              <Text style={styles.navText}>次へ ▶</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

function chapterName(i: number): string {
  return i === TUTORIAL.length - 1 ? '最終章' : `第${'一二三四五六七八九'[i]}章`;
}

/** 本文の後ろで動く、リアルでシュールな背景。 */
function Backdrop({ page, t, W, H }: { page: TutorialPage; t: number; W: number; H: number }) {
  const zoom = 1.15 + 0.1 * Math.sin(t * 0.25);
  const peek = (t % 6) / 6; // 6 秒ごとに横から顔を出す
  const peekX = peek < 0.2 ? W + 20 - (peek / 0.2) * W * 0.42 : peek < 0.45 ? W * 0.58 + 20 : peek < 0.6 ? W * 0.58 + 20 + ((peek - 0.45) / 0.15) * W * 0.5 : W * 2;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Cover img={page.background} W={W} H={H} scale={zoom} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.25)' }]} />
      <Art img={page.looming} cx={W / 2 + Math.sin(t * 0.6) * W * 0.06} cy={H * 0.5 + Math.cos(t * 0.45) * H * 0.04} w={W * 1.05} opacity={0.55} rotate={Math.sin(t * 0.3) * 4} />
      {page.peeker && <Art img={page.peeker} cx={peekX} cy={H * 0.78} w={W * 0.5} rotate={-10} />}
      {page.papers &&
        [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const y = ((t * (40 + i * 9) + i * 137) % (H + 80)) - 40;
          const x = (i * 0.15 + 0.05) * W + Math.sin(t * 1.3 + i) * 20;
          return <View key={i} style={[styles.paper, { left: x, top: y, transform: [{ rotate: `${t * (60 + i * 25)}deg` }] }]} />;
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  black: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  letterbox: { position: 'absolute', left: 0, right: 0, backgroundColor: '#000' },
  subtitleRow: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  subtitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 25,
    textShadowColor: '#000',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 2 },
  },
  subtitleHero: { color: '#fde047', fontSize: 20 },
  skip: { position: 'absolute', right: 12, backgroundColor: 'rgba(255,255,255,0.18)', borderColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  skipInline: { backgroundColor: 'rgba(0,0,0,0.45)', borderColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  skipText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  centerText: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  topText: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  shout: { color: '#fff', fontSize: 46, fontWeight: '900', textAlign: 'center', lineHeight: 58, textShadowColor: '#dc2626', textShadowRadius: 1, textShadowOffset: { width: 4, height: 4 } },
  gold: { color: '#fcd34d', fontSize: 34, fontWeight: '900', letterSpacing: 2, textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 3 } },
  titleSmall: { color: '#fff', fontSize: 16, fontWeight: '800', marginBottom: 8, textShadowColor: '#000', textShadowRadius: 6 },
  title: { color: '#fcd34d', fontSize: 54, fontWeight: '900', textAlign: 'center', lineHeight: 64, textShadowColor: '#7c2d12', textShadowRadius: 1, textShadowOffset: { width: 4, height: 5 } },
  exitSign: { position: 'absolute', alignSelf: 'center', backgroundColor: '#16a34a', borderRadius: 6, borderWidth: 3, borderColor: '#fff', paddingHorizontal: 12, paddingVertical: 4 },
  exitText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  copier: { position: 'absolute', backgroundColor: '#cbd5e1', borderRadius: 8, borderWidth: 3, borderColor: '#475569', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  copierSlot: { position: 'absolute', top: 8, left: 8, right: 8, height: 8, backgroundColor: '#1f2937' },
  copierText: { color: '#dc2626', fontWeight: '900', fontSize: 16 },
  tag: { position: 'absolute', textAlign: 'center', color: '#fff', fontWeight: '900', fontSize: 16, textShadowColor: '#000', textShadowRadius: 6 },
  tutorialTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14 },
  chapter: { color: '#fcd34d', fontSize: 22, fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  narration: {
    color: '#fde68a',
    fontStyle: 'italic',
    fontSize: 13,
    fontWeight: '700',
    marginHorizontal: 16,
    marginTop: 6,
    textShadowColor: '#000',
    textShadowRadius: 5,
  },
  cardScroll: { flex: 1 },
  cardWrap: { flexGrow: 1, justifyContent: 'center', padding: 14 },
  card: { backgroundColor: 'rgba(255,255,255,0.84)', borderRadius: 16, padding: 14, gap: 8 },
  cardTitle: { fontSize: 22, fontWeight: '900', color: THEME.text },
  cardLead: { fontSize: 14, fontWeight: '700', color: '#334155', lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 10, padding: 8 },
  // 見本の背景はゲームの床と同じ色（プレイ中の見え方に近づける）
  spriteBox: { width: 60, height: 60, borderRadius: 10, backgroundColor: '#e7e1d3', borderColor: '#d6cfbe', borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontSize: 14, fontWeight: '900', color: THEME.text },
  rowText: { fontSize: 12, color: '#475569', lineHeight: 17 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 8, gap: 10 },
  navButton: { flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  navPlay: { backgroundColor: THEME.primary },
  navGhost: { backgroundColor: 'rgba(255,255,255,0.9)' },
  navText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  navGhostText: { color: THEME.text, fontWeight: '900', fontSize: 16 },
  pageNo: { color: '#fff', fontWeight: '900', fontSize: 14, textShadowColor: '#000', textShadowRadius: 4 },
  paper: { position: 'absolute', width: 26, height: 34, backgroundColor: '#f8fafc', borderColor: '#cbd5e1', borderWidth: 1 },
});

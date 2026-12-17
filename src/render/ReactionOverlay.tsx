import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { REACTION_TIMING } from "../data/reactions";
import { ART } from "../generated/artManifest";
import type { ActiveReaction } from "../reaction/director";

/**
 * リアクション演出の表示。画面中央に人物のリアル画像を大きく出し、セリフを重ねる。
 * 中央に出すのは最初の一瞬（def.duration）だけで、そのあとは小さくなって画面の上の方に移り、
 * セリフを読み終えられるまで残る（プレイの邪魔にならないように。暗くする幕も消える）。
 * - タッチは通す（pointerEvents="none"）ので、表示中も操作できる
 * - 画像が見つからない・読み込めないときは、画像なしでセリフだけ出す（止まらない）
 * - 顔が画面からはみ出さないよう、画面の幅・高さの両方から大きさを決める
 */
interface Props {
  reaction: ActiveReaction | null;
  width: number;
  height: number;
  /** 上下の安全領域（ノッチ・ジェスチャーバー）。 */
  insetTop: number;
  insetBottom: number;
}

const BURST = ART["Effects/Impact/impact_burst"];

export function ReactionOverlay({
  reaction,
  width,
  height,
  insetTop,
  insetBottom,
}: Props) {
  const pop = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const settle = useRef(new Animated.Value(0)).current;
  const [failed, setFailed] = useState<string | null>(null);
  const [shown, setShown] = useState<ActiveReaction | null>(null);
  const key = reaction?.key ?? 0;

  useEffect(() => {
    if (!reaction) return;
    setShown(reaction);
    const ms = reaction.duration * 1000;
    const out = Math.min(180, ms * 0.3);
    const popMs = Math.min(
      ms - out,
      reaction.def.duration * 1000 * REACTION_TIMING.durationScale,
    );
    pop.setValue(0);
    settle.setValue(0);
    fade.setValue(1);
    flash.setValue(1);
    shake.setValue(0);
    const anim = Animated.parallel([
      Animated.timing(pop, {
        toValue: 1,
        duration: 140,
        easing: Easing.out(Easing.back(2.2)),
        useNativeDriver: true,
      }),
      Animated.timing(flash, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.sequence([
        ...[1, -1, 0.7, -0.6, 0.3, 0].map((v) =>
          Animated.timing(shake, {
            toValue: v * reaction.def.shake,
            duration: 40,
            useNativeDriver: true,
          }),
        ),
      ]),
      Animated.sequence([
        Animated.delay(Math.max(0, popMs)),
        Animated.timing(settle, {
          toValue: 1,
          duration: 240,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(Math.max(0, ms - out)),
        Animated.timing(fade, {
          toValue: 0,
          duration: out,
          useNativeDriver: true,
        }),
      ]),
    ]);
    anim.start(({ finished }) => {
      if (finished) setShown((s) => (s?.key === reaction.key ? null : s));
    });
    return () => anim.stop();
    // key が変わったときだけ始め直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!shown || width <= 0 || height <= 0)
    return Platform.OS === "web" ? <Preload /> : null;
  const def = shown.def;
  const art =
    shown.image && failed !== shown.image ? ART[shown.image] : undefined;
  const overlay = def.overlay ? ART[def.overlay] : undefined;
  const background = def.background ? ART[def.background] : undefined;

  // 画像の大きさ：幅・高さの上限の小さいほうに合わせる（縦長の画面でも顔が切れない）
  const usableH = height - insetTop - insetBottom;
  let imgW = 0;
  let imgH = 0;
  if (art) {
    const maxW = width * REACTION_TIMING.maxImageWidth;
    const maxH = usableH * REACTION_TIMING.maxImageHeight;
    const s = Math.min(maxW / art.w, maxH / art.h);
    imgW = art.w * s;
    imgH = art.h * s;
  }
  const centerY = insetTop + usableH * 0.42;
  const burstSize = Math.max(imgW, imgH, 220) * 1.7;
  // 上の方に移ったときの位置：HUD のすぐ下に画像の上端が来るように。画面の中心を基準に縮むので、そのずれも足す
  const k = REACTION_TIMING.settleScale;
  const cy0 = height / 2;
  const settledY = art
    ? insetTop + 8 + (imgH * k) / 2
    : insetTop + 30;
  const stageTy = settledY - cy0 - (centerY - cy0) * k;
  const bubbleTop = art ? centerY + imgH / 2 - 6 : centerY - 30;
  const bubbleSettled = art ? settledY + (imgH * k) / 2 - 4 : settledY;
  const stageScale = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [1, k],
  });
  const stageY = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [0, stageTy],
  });
  const bubbleY = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [0, bubbleSettled - bubbleTop],
  });
  const bubbleScale = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.82],
  });
  const backdrop = settle.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [1.45, 1] });
  const rotate = pop.interpolate({
    inputRange: [0, 1],
    outputRange: [
      `${shown.key % 2 ? -8 : 8}deg`,
      `${shown.key % 2 ? -2 : 2}deg`,
    ],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { opacity: fade, transform: [{ translateX: shake }] },
      ]}
      testID="reaction-overlay"
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdrop }]}>
        <View style={[StyleSheet.absoluteFill, styles.dim]} />
        {background && (
          <Image
            source={background.source}
            resizeMode="cover"
            style={[
              styles.background,
              { position: "absolute", left: 0, top: 0, width, height },
            ]}
          />
        )}
      </Animated.View>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ translateY: stageY }, { scale: stageScale }] },
        ]}
      >
        {BURST && (
          <Animated.Image
            source={BURST.source}
            style={{
              position: "absolute",
              width: burstSize,
              height: burstSize,
              left: width / 2 - burstSize / 2,
              top: centerY - burstSize / 2,
              transform: [{ scale }],
            }}
          />
        )}
        {art && (
          <Animated.View
            style={{
              position: "absolute",
              left: width / 2 - imgW / 2,
              top: centerY - imgH / 2,
              width: imgW,
              height: imgH,
              transform: [{ scale }, { rotate }],
            }}
          >
            <Image
              testID="reaction-image"
              source={art.source}
              style={{ width: imgW, height: imgH }}
              onError={() => setFailed(shown.image)}
            />
            {overlay && (
              <Image
                source={overlay.source}
                style={{
                  position: "absolute",
                  width: imgW * 0.62,
                  height: (imgW * 0.62 * overlay.h) / overlay.w,
                  right: -imgW * 0.18,
                  bottom: imgH * 0.05,
                  transform: [{ rotate: "-12deg" }],
                }}
              />
            )}
          </Animated.View>
        )}
      </Animated.View>
      {shown.text !== "" && (
        <Animated.View
          style={[
            styles.bubbleRow,
            {
              top: bubbleTop,
              transform: [{ translateY: bubbleY }, { scale: bubbleScale }],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.bubble,
              { maxWidth: width - 24, transform: [{ scale }] },
            ]}
          >
            <Text
              style={[styles.line, { fontSize: lineSize(shown.text, width) }]}
              numberOfLines={2}
              adjustsFontSizeToFit
              testID="reaction-line"
            >
              {shown.text}
            </Text>
          </Animated.View>
        </Animated.View>
      )}
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.flash, { opacity: flash }]}
      />
    </Animated.View>
  );
}

/**
 * ブラウザ版：素材を先に読み込んでおく（初めての演出で画像が遅れて出ないように。読み込んだ素材は PWA のキャッシュにも入る）。
 * スマホ版は素材がアプリに入っているので不要。
 */
function Preload() {
  return (
    <View pointerEvents="none" style={styles.preload}>
      {Object.entries(ART).map(([k, a]) => (
        <Image key={k} source={a.source} style={styles.preloadImage} />
      ))}
    </View>
  );
}

/** セリフが1行に収まる文字の大きさ（長いセリフは小さく）。 */
function lineSize(text: string, width: number): number {
  const fit = (width - 84) / Math.max(1, text.length);
  return Math.max(15, Math.min(24, Math.floor(fit)));
}

const styles = StyleSheet.create({
  preload: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 1,
    height: 1,
    opacity: 0,
    overflow: "hidden",
  },
  preloadImage: { width: 1, height: 1 },
  dim: { backgroundColor: "rgba(10,14,25,0.28)" },
  background: { opacity: 0.55 },
  flash: { backgroundColor: "#ffffff" },
  bubbleRow: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  bubble: {
    backgroundColor: "#ffffff",
    borderColor: "#111827",
    borderWidth: 3,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  line: {
    fontSize: 22,
    fontWeight: "900",
    color: "#b91c1c",
    textAlign: "center",
  },
});

import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { updateSettings } from '../meta/progress';
import { APP_VERSION } from '../online/config';
import { SENSITIVITY_RANGE, type SaveData } from '../save/saveData';
import { ScreenHeader } from '../ui/ScreenHeader';
import { THEME } from '../ui/theme';

interface Props {
  save: SaveData;
  onChange: (save: SaveData) => void;
  onPrivacy: () => void;
  /** ランキングのデータを削除する（オンライン機能がないときは null）。成功したら true。 */
  onDeleteOnlineData: (() => Promise<boolean>) | null;
  onBack: () => void;
}

/** 設定（GAME_SPEC 16章：音量・振動・操作感度・プライバシー関連リンク）。 */
export function SettingsScreen({ save, onChange, onPrivacy, onDeleteOnlineData, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const st = save.settings;
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const set = (patch: Partial<SaveData['settings']>) => onChange(updateSettings(save, patch));
  const step = (d: number) =>
    set({ sensitivity: Math.round(Math.min(SENSITIVITY_RANGE.max, Math.max(SENSITIVITY_RANGE.min, st.sensitivity + d)) * 100) / 100 });

  return (
    <View style={styles.root}>
      <ScreenHeader title="設定" onBack={onBack} />
      <ScrollView contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}>
        <Toggle label="サウンド" value={st.sound} onChange={(v) => set({ sound: v })} testID="set-sound" />
        <Toggle
          label="振動"
          note={Platform.OS === 'web' ? 'スマホアプリ版で使えます' : undefined}
          value={st.vibration}
          onChange={(v) => set({ vibration: v })}
          testID="set-vibration"
        />
        <View style={styles.item}>
          <View style={styles.itemText}>
            <Text style={styles.label}>左右操作の感度</Text>
            <Text style={styles.note}>大きいほど、少しのドラッグで大きく動きます</Text>
          </View>
          <View style={styles.stepper}>
            <Pressable onPress={() => step(-0.1)} style={styles.stepBtn} testID="sens-minus">
              <Text style={styles.stepText}>−</Text>
            </Pressable>
            <Text style={styles.stepValue} testID="sens-value">
              {Math.round(st.sensitivity * 100)}%
            </Text>
            <Pressable onPress={() => step(0.1)} style={styles.stepBtn} testID="sens-plus">
              <Text style={styles.stepText}>＋</Text>
            </Pressable>
          </View>
        </View>
        <Toggle label="フレームレート表示" note="動作の確認用（ゲーム中の左上に表示）" value={st.showFps} onChange={(v) => set({ showFps: v })} testID="set-fps" />

        <Text style={styles.section}>プライバシー</Text>
        <Pressable onPress={onPrivacy} style={styles.item} testID="open-privacy">
          <Text style={styles.label}>プライバシーポリシー</Text>
          <Text style={styles.chev}>›</Text>
        </Pressable>
        {onDeleteOnlineData && (
          <View style={styles.item}>
            <View style={styles.itemText}>
              <Text style={styles.label}>ランキングのデータを削除</Text>
              <Text style={styles.note}>
                サーバー上の表示名・記録・順位をすべて削除します（{save.online.name ?? '未登録'}）。端末の進行は消えません。
              </Text>
              {message && <Text style={styles.msg}>{message}</Text>}
            </View>
            <Pressable
              testID="delete-online"
              onPress={async () => {
                if (!confirming) {
                  setConfirming(true);
                  setMessage('もう一度押すと削除します（元に戻せません）');
                  return;
                }
                setConfirming(false);
                const ok = await onDeleteOnlineData();
                setMessage(ok ? '削除しました' : '通信できませんでした。通信できる場所でもう一度お試しください。');
              }}
              style={[styles.dangerBtn, confirming && styles.dangerOn]}
            >
              <Text style={[styles.dangerText, confirming && { color: '#fff' }]}>{confirming ? '削除する' : '削除'}</Text>
            </Pressable>
          </View>
        )}
        <Text style={styles.version}>バージョン {APP_VERSION}</Text>
        <Text style={styles.credit} testID="credits">
          あらすじ・チュートリアルの声：Open JTalk（名古屋工業大学）と HTS Voice「Mei」（© 2009-2013 Nagoya Institute of Technology、CC BY 3.0）で合成し、加工しています。
        </Text>
      </ScrollView>
    </View>
  );
}

function Toggle({ label, note, value, onChange, testID }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.item} testID={testID} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={styles.itemText}>
        <Text style={styles.label}>{label}</Text>
        {note && <Text style={styles.note}>{note}</Text>}
      </View>
      <View style={[styles.switch, value && styles.switchOn]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  list: { padding: 12, gap: 8 },
  section: { color: '#fde68a', fontWeight: '900', marginTop: 12 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 14, gap: 10 },
  itemText: { flex: 1 },
  label: { fontSize: 15, fontWeight: '800', color: THEME.text },
  note: { fontSize: 11, color: THEME.textSub, marginTop: 2 },
  msg: { fontSize: 12, color: THEME.primary, marginTop: 4, fontWeight: '700' },
  switch: { width: 50, height: 30, borderRadius: 15, backgroundColor: '#cbd5e1', padding: 3 },
  switchOn: { backgroundColor: '#22c55e' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
  knobOn: { transform: [{ translateX: 20 }] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, fontWeight: '900', color: THEME.text },
  stepValue: { minWidth: 48, textAlign: 'center', fontWeight: '900', color: THEME.text },
  chev: { fontSize: 22, color: THEME.textSub },
  dangerBtn: { backgroundColor: '#fee2e2', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  dangerOn: { backgroundColor: '#dc2626' },
  dangerText: { color: '#7f1d1d', fontWeight: '900' },
  version: { color: '#94a3b8', textAlign: 'center', marginTop: 16, fontSize: 12 },
  credit: { color: '#94a3b8', textAlign: 'center', marginTop: 6, fontSize: 10, lineHeight: 15 },
});

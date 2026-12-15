import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import policy from '../data/privacy-policy.json';
import { ScreenHeader } from '../ui/ScreenHeader';
import { THEME } from '../ui/theme';

/** プライバシーポリシー（アプリ内）。同じ内容を Web ページ（privacy.html）にも書き出している。 */
export function PrivacyScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <ScreenHeader title="プライバシーポリシー" onBack={onBack} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={styles.title}>{policy.title}</Text>
        <Text style={styles.updated}>最終更新日：{policy.updated}</Text>
        {policy.sections.map((s) => (
          <View key={s.heading} style={styles.section}>
            <Text style={styles.heading}>{s.heading}</Text>
            <Text style={styles.text}>{s.body}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  body: { margin: 12, padding: 16, backgroundColor: '#fff', borderRadius: 14 },
  title: { fontSize: 18, fontWeight: '900', color: THEME.text },
  updated: { fontSize: 12, color: THEME.textSub, marginTop: 4 },
  section: { marginTop: 14 },
  heading: { fontSize: 15, fontWeight: '800', color: THEME.text },
  text: { fontSize: 13, lineHeight: 21, color: THEME.text, marginTop: 4 },
});

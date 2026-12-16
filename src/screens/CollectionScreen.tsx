import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACHIEVEMENTS } from '../data/achievements';
import { CATEGORY_NAMES, COLLECTION, type CollectionCategory } from '../data/collection';
import { PEOPLE, type PersonId } from '../data/people';
import { TITLES } from '../data/titles';
import { ART } from '../generated/artManifest';
import { achievementProgress, selectTitle } from '../meta/progress';
import type { SaveData } from '../save/saveData';
import { ScreenHeader } from '../ui/ScreenHeader';
import { THEME } from '../ui/theme';

type Tab = 'collection' | 'achievements' | 'titles';

interface Props {
  save: SaveData;
  onChange: (save: SaveData) => void;
  onBack: () => void;
}

/** コレクション：図鑑・実績・称号（GAME_SPEC 13.2・13.3）。 */
export function CollectionScreen({ save, onChange, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('collection');
  const found = COLLECTION.filter((c) => save.collection[c.id]).length;
  const done = ACHIEVEMENTS.filter((a) => save.achievements[a.id]).length;

  return (
    <View style={styles.root}>
      <ScreenHeader title="コレクション" coins={save.coins} onBack={onBack} />
      <View style={styles.tabs}>
        {(
          [
            ['collection', `図鑑 ${found}/${COLLECTION.length}`],
            ['achievements', `実績 ${done}/${ACHIEVEMENTS.length}`],
            ['titles', `称号 ${save.titles.unlocked.length}/${TITLES.length}`],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <Pressable key={id} onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabOn]} testID={`tab-${id}`}>
            <Text style={[styles.tabText, tab === id && styles.tabTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}>
        {tab === 'collection' &&
          (Object.keys(CATEGORY_NAMES) as CollectionCategory[]).map((cat) => (
            <View key={cat}>
              <Text style={styles.section}>{CATEGORY_NAMES[cat]}</Text>
              {COLLECTION.filter((c) => c.category === cat).map((c) => {
                const got = !!save.collection[c.id];
                const art = got && c.image ? ART[c.image] : undefined;
                const person = c.category === 'person' ? PEOPLE[c.id.slice('person:'.length) as PersonId] : undefined;
                return (
                  <View key={c.id} style={[styles.card, styles.cardRow, !got && styles.cardLocked]} testID={`entry-${c.id}`}>
                    {art && <Image source={art.source} style={[styles.thumb, { width: (THUMB_H * art.w) / art.h }]} />}
                    <View style={styles.cardBody}>
                      <Text style={styles.cardTitle}>{got ? c.name : '？？？'}</Text>
                      <Text style={styles.cardText}>
                        {got ? c.text : c.category === 'rare' ? 'まだ見ていない（ごくまれに起きる）' : 'まだ出会っていない'}
                      </Text>
                      {got && person && (
                        <Text style={styles.records} testID={`records-${person.id}`}>
                          {person.records.map((r) => `${r.label} ${save.encounters[r.key] ?? 0}回`).join('　')}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          ))}

        {tab === 'achievements' &&
          ACHIEVEMENTS.map((a) => {
            const got = !!save.achievements[a.id];
            const prog = achievementProgress(a.id, save);
            return (
              <View key={a.id} style={[styles.card, !got && styles.cardLocked]} testID={`achievement-${a.id}`}>
                <View style={styles.cardRow}>
                  <Text style={styles.cardTitle}>
                    {got ? '★ ' : '☆ '}
                    {a.name}
                  </Text>
                  <Text style={styles.reward}>{a.reward} コイン</Text>
                </View>
                <Text style={styles.cardText}>{a.description}</Text>
                {!got && prog && (
                  <View style={styles.progOuter}>
                    <View style={[styles.progInner, { width: `${(prog.value / prog.target) * 100}%` }]} />
                    <Text style={styles.progText}>
                      {prog.value}/{prog.target}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}

        {tab === 'titles' &&
          TITLES.map((t) => {
            const got = save.titles.unlocked.includes(t.id);
            const using = save.titles.selected === t.id;
            return (
              <Pressable
                key={t.id}
                disabled={!got || using}
                onPress={() => {
                  const r = selectTitle(save, t.id);
                  if (r.ok) onChange(r.save);
                }}
                style={[styles.card, !got && styles.cardLocked, using && styles.cardUsing]}
                testID={`title-${t.id}`}
              >
                <View style={styles.cardRow}>
                  <Text style={styles.cardTitle}>{got ? t.name : '？？？'}</Text>
                  <Text style={styles.reward}>{using ? '使用中' : got ? 'タップで使う' : ''}</Text>
                </View>
                <Text style={styles.cardText}>{t.howTo}</Text>
              </Pressable>
            );
          })}
      </ScrollView>
    </View>
  );
}

const THUMB_H = 72;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingBottom: 8 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center' },
  tabOn: { backgroundColor: '#fff' },
  tabText: { color: '#e2e8f0', fontWeight: '800', fontSize: 12 },
  tabTextOn: { color: THEME.text },
  list: { padding: 12, gap: 8 },
  section: { color: '#fde68a', fontWeight: '900', fontSize: 14, marginTop: 8, marginBottom: 6 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 10, marginBottom: 6 },
  cardLocked: { backgroundColor: '#cbd5e1' },
  cardUsing: { borderWidth: 3, borderColor: THEME.accent },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  cardBody: { flex: 1 },
  thumb: { height: THUMB_H, borderRadius: 8, backgroundColor: '#f1f5f9' },
  records: { fontSize: 11, color: '#b45309', fontWeight: '800', marginTop: 4 },
  cardTitle: { fontWeight: '900', fontSize: 15, color: THEME.text },
  cardText: { fontSize: 12, color: THEME.textSub, marginTop: 2 },
  reward: { fontSize: 11, color: '#a16207', fontWeight: '800' },
  progOuter: { marginTop: 6, height: 14, borderRadius: 7, backgroundColor: '#e2e8f0', overflow: 'hidden', justifyContent: 'center' },
  progInner: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#22c55e' },
  progText: { textAlign: 'center', fontSize: 10, fontWeight: '800', color: THEME.text },
});

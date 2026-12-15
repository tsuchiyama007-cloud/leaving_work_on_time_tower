import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ABILITIES } from '../data/abilities';
import { achievementById } from '../data/achievements';
import { CHARACTERS, CHARACTER_IDS } from '../data/characters';
import { SKINS } from '../data/skins';
import { buySkin, characterRequirementMet, selectCharacter, selectSkin, unlockCharacter, type ShopResult } from '../meta/progress';
import { selectedSkinId, type SaveData } from '../save/saveData';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { ScreenHeader } from '../ui/ScreenHeader';
import { THEME } from '../ui/theme';

interface Props {
  save: SaveData;
  onChange: (save: SaveData) => void;
  onBack: () => void;
}

/** キャラクター選択・解放・スキン（GAME_SPEC 13.2）。 */
export function CharacterScreen({ save, onChange, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);

  const apply = (r: ShopResult, ok: string) => {
    if (r.ok) {
      onChange(r.save);
      setMessage(ok);
    } else {
      setMessage(r.reason);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="キャラクター" coins={save.coins} onBack={onBack} />
      {message && (
        <Text style={styles.message} testID="shop-message">
          {message}
        </Text>
      )}
      <ScrollView contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}>
        {CHARACTER_IDS.map((id) => {
          const c = CHARACTERS[id];
          const ab = ABILITIES[c.abilityId];
          const unlocked = save.characters.unlocked.includes(id);
          const selected = save.characters.selected === id;
          const reqOk = characterRequirementMet(save, id);
          const skinId = selectedSkinId(save, id);
          return (
            <View key={id} style={[styles.card, selected && styles.cardSelected]} testID={`character-${id}`}>
              <View style={styles.cardTop}>
                <CharacterAvatar characterId={id} skinId={skinId} size={72} locked={!unlocked} />
                <View style={styles.info}>
                  <Text style={styles.role}>{c.role}</Text>
                  <Text style={styles.name}>{c.name}</Text>
                  <Text style={styles.stats}>
                    HP {c.maxHp}　攻撃 {c.attackMultiplier.toFixed(1)}　速さ {Math.round((c.moveSpeed / 520) * 100)}%
                  </Text>
                  <Text style={styles.ability}>
                    {ab.name}：{ab.description}（{ab.cooldown}秒ごと）
                  </Text>
                </View>
              </View>
              <Text style={styles.desc}>{c.description}</Text>

              {unlocked ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    disabled={selected}
                    onPress={() => apply(selectCharacter(save, id), `${c.name}を選びました`)}
                    style={[styles.action, selected ? styles.actionDone : styles.actionSelect]}
                    testID={`select-${id}`}
                  >
                    <Text style={styles.actionText}>{selected ? '選択中' : 'このキャラで出社'}</Text>
                  </Pressable>
                  <View style={styles.skins}>
                    {SKINS.filter((s) => s.characterId === id).map((s) => {
                      const owned = save.skins.owned.includes(s.id);
                      const using = skinId === s.id;
                      return (
                        <Pressable
                          key={s.id}
                          accessibilityRole="button"
                          testID={`skin-${s.id}`}
                          onPress={() =>
                            owned ? apply(selectSkin(save, s.id), `スキン「${s.name}」にしました`) : apply(buySkin(save, s.id), `スキン「${s.name}」を買いました`)
                          }
                          style={[styles.skin, using && styles.skinUsing]}
                        >
                          <View style={[styles.swatch, { backgroundColor: s.colors.suit }]}>
                            <View style={[styles.swatchTie, { backgroundColor: s.colors.tie }]} />
                          </View>
                          <Text style={styles.skinName}>{s.name}</Text>
                          <Text style={styles.skinPrice}>{owned ? (using ? '使用中' : '持っている') : `${s.price} コイン`}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => apply(unlockCharacter(save, id), `${c.name}を解放しました！`)}
                  style={[styles.action, reqOk && save.coins >= c.price ? styles.actionBuy : styles.actionLocked]}
                  testID={`unlock-${id}`}
                >
                  <Text style={styles.actionText}>
                    {reqOk ? `${c.price} コインで解放` : `条件：実績「${achievementById(c.requiresAchievement ?? '')?.name ?? ''}」＋${c.price} コイン`}
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })}
        <Text style={styles.note}>デイリーチャレンジは公平のため、新人社員（強化なし）で挑戦します。スキンは見た目だけなので使えます。</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  message: { textAlign: 'center', color: '#fde68a', fontWeight: '800', paddingVertical: 6 },
  list: { padding: 14, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 14, borderWidth: 3, borderColor: 'transparent' },
  cardSelected: { borderColor: THEME.accent },
  cardTop: { flexDirection: 'row', gap: 12 },
  info: { flex: 1 },
  role: { color: THEME.textSub, fontSize: 12, fontWeight: '700' },
  name: { color: THEME.text, fontSize: 18, fontWeight: '900' },
  stats: { color: THEME.text, fontSize: 13, marginTop: 2, fontWeight: '700' },
  ability: { color: '#15803d', fontSize: 12, marginTop: 2, fontWeight: '700' },
  desc: { color: THEME.textSub, fontSize: 12, marginTop: 8 },
  action: { marginTop: 10, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  actionSelect: { backgroundColor: THEME.primary },
  actionDone: { backgroundColor: '#94a3b8' },
  actionBuy: { backgroundColor: '#ca8a04' },
  actionLocked: { backgroundColor: '#64748b' },
  actionText: { color: '#fff', fontWeight: '900', fontSize: 14, textAlign: 'center' },
  skins: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  skin: { width: 96, alignItems: 'center', padding: 6, borderRadius: 10, backgroundColor: '#f1f5f9', borderWidth: 2, borderColor: 'transparent' },
  skinUsing: { borderColor: THEME.primary },
  swatch: { width: 34, height: 34, borderRadius: 8, alignItems: 'center' },
  swatchTie: { width: 6, height: 22, marginTop: 4 },
  skinName: { fontSize: 11, fontWeight: '800', color: THEME.text, marginTop: 4, textAlign: 'center' },
  skinPrice: { fontSize: 10, color: THEME.textSub },
  note: { color: '#94a3b8', fontSize: 12, textAlign: 'center', marginTop: 4 },
});

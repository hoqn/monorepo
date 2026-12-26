import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TERMS } from '@/data/terms';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function TermSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const term = TERMS.find((t) => t.id === id);

  if (!term) {
    return (
      <View style={[styles.container, { backgroundColor: colors.surface }]}>
        <Text style={[styles.missing, { color: colors.textSecondary }]}>용어를 찾지 못했어요.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={styles.container}
    >
      <View style={styles.topRow}>
        <View style={[styles.catBadge, { backgroundColor: colors.accentSoft }]}>
          <Text style={[styles.catText, { color: colors.accent }]}>
            {TERM_CATEGORY_LABEL[term.category]}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={() => router.back()}
          hitSlop={10}
          style={[styles.closeBtn, { backgroundColor: colors.surfaceSecondary }]}
        >
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      <Text style={[styles.title, { color: colors.text }]}>{term.term}</Text>
      {(term.japanese || term.romaji) && (
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          {[term.japanese, term.romaji].filter(Boolean).join(' · ')}
        </Text>
      )}

      <View style={[styles.shortBox, { backgroundColor: colors.bg }]}>
        <Text style={[styles.shortText, { color: colors.text }]}>{term.shortDefinition}</Text>
      </View>

      <Text style={[styles.longText, { color: colors.textSecondary }]}>{term.longDefinition}</Text>

      {term.aliases && term.aliases.length > 0 && (
        <Text style={[styles.aliasText, { color: colors.textTertiary }]}>
          다른 말: {term.aliases.join(', ')}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACE.xl,
    gap: SPACE.md,
    paddingBottom: 36,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  catText: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sub: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: -6,
  },
  shortBox: {
    borderRadius: RADIUS.md,
    padding: SPACE.lg,
    marginTop: 4,
  },
  shortText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 23,
  },
  longText: {
    fontSize: 15,
    lineHeight: 23,
  },
  aliasText: {
    fontSize: 13,
    marginTop: 4,
  },
  missing: {
    fontSize: 15,
    textAlign: 'center',
    marginTop: 40,
  },
});

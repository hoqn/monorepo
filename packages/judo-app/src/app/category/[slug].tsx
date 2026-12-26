import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { TECHNIQUES } from '@/data/techniques';
import { categoryMetaOf } from '@/data/categories';
import { TechniqueRow } from '@/components/TechniqueRow';
import { RADIUS, SPACE, categoryTint, useThemeColors } from '@/theme/colors';

export default function CategoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const colors = useThemeColors();
  const meta = slug ? categoryMetaOf(slug) : undefined;
  const [coreOnly, setCoreOnly] = useState(false);

  const items = useMemo(
    () => TECHNIQUES.filter((t) => t.category === slug),
    [slug],
  );
  const hasCore = useMemo(() => items.some((t) => t.isCore), [items]);
  const visible = useMemo(
    () => (coreOnly ? items.filter((t) => t.isCore) : items),
    [coreOnly, items],
  );

  if (!meta) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          분류를 찾을 수 없어요.
        </Text>
      </View>
    );
  }

  const tint = categoryTint(colors, meta.slug);

  return (
    <>
      <Stack.Screen options={{ title: meta.label }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
      >
        <Link.AppleZoomTarget>
          <View
            collapsable={false}
            style={[
              styles.banner,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.kanjiChip, { backgroundColor: tint.bg }]}>
              <Text style={[styles.kanjiText, { color: tint.fg }]}>{meta.kanji}</Text>
            </View>
            <View style={styles.bannerBody}>
              <Text style={[styles.bannerTitle, { color: colors.text }]}>
                {meta.group} · {meta.count}개
              </Text>
              <Text style={[styles.bannerSub, { color: colors.textSecondary }]}>
                {meta.subtitle}
              </Text>
            </View>
          </View>
        </Link.AppleZoomTarget>

        {hasCore && (
          <View style={styles.filterRow}>
            {[
              { label: `전체 ${items.length}`, active: !coreOnly, onPress: () => setCoreOnly(false) },
              {
                label: `입문 핵심 ${items.filter((t) => t.isCore).length}`,
                active: coreOnly,
                onPress: () => setCoreOnly(true),
              },
            ].map((chip) => (
              <Pressable
                key={chip.label}
                onPress={() => {
                  void Haptics.selectionAsync();
                  chip.onPress();
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: chip.active ? colors.accent : colors.surface,
                    borderColor: chip.active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: chip.active ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <View
          style={[
            styles.listCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {visible.map((tech, idx) => (
            <TechniqueRow
              key={tech.id}
              technique={tech}
              href={`/technique/${tech.id}`}
              showDivider={idx < visible.length - 1}
            />
          ))}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: SPACE.lg,
    gap: SPACE.md,
    paddingBottom: 32,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    padding: SPACE.lg,
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  kanjiChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  kanjiText: {
    fontSize: 15,
    fontWeight: '800',
  },
  bannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  filterChip: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listCard: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingText: {
    fontSize: 15,
  },
});

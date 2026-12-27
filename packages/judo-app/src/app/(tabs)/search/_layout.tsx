import React from 'react';
import { Stack } from 'expo-router';
import { useThemeColors } from '@/theme/colors';

export default function SearchLayout() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: canvas },
        headerTintColor: colors.accent,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerLargeTitleStyle: { color: colors.text, fontWeight: '800' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: canvas },
      }}
    >
      <Stack.Screen name="index" />
    </Stack>
  );
}

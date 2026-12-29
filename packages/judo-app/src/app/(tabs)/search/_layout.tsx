import React from 'react';
import { Stack } from 'expo-router';
import { useThemeColors } from '@/theme/colors';

export default function SearchLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerTitleStyle: { color: colors.ink, fontWeight: '700' },
        headerLargeTitleStyle: { color: colors.ink, fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" />
    </Stack>
  );
}

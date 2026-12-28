import React from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { NativeTabs } from 'expo-router/native-tabs';
import { useThemeColors } from '@/theme/colors';

/**
 * v5 2+1 네이티브 탭: 「도감」 · 「기록」 + iOS 26에서 따로 떠 있는 「검색」(role="search").
 */
export default function TabsLayout() {
  const colors = useThemeColors();

  return (
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="grid-view" />}
        />
        <NativeTabs.Trigger.Label>도감</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="log">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'calendar', selected: 'calendar' }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="calendar-month" />}
        />
        <NativeTabs.Trigger.Label>기록</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search" role="search">
        <NativeTabs.Trigger.Icon
          sf="magnifyingglass"
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="search" />}
        />
        <NativeTabs.Trigger.Label>검색</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

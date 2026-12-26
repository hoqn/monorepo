import React from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { NativeTabs } from 'expo-router/native-tabs';
import { useThemeColors } from '@/theme/colors';

export default function TabsLayout() {
  const colors = useThemeColors();

  return (
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'safari', selected: 'safari.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="explore" />}
        />
        <NativeTabs.Trigger.Label>탐색</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="compare">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'square.split.2x1', selected: 'square.split.2x1.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="compare-arrows" />}
        />
        <NativeTabs.Trigger.Label>비교</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="basics">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'book', selected: 'book.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="menu-book" />}
        />
        <NativeTabs.Trigger.Label>기초·용어</NativeTabs.Trigger.Label>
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

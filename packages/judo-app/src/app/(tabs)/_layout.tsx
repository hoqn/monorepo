import React from 'react';
import { View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { NativeTabs } from 'expo-router/native-tabs';
import { GlassTabBar } from '@/components/GlassTabBar';

/**
 * 세 탭 「도감」 · 「기록」 · 「검색」.
 * 화면은 NativeTabs가 그대로 들고 있어 탭마다 상태와 스크롤 위치가 남는다.
 * iOS 26 시스템 탭 막대는 폭을 넓힐 수 없어(화면 폭의 약 70%) `hidden`으로 숨기고,
 * 폭을 다 쓰는 GlassTabBar를 그 자리에 직접 그린다 (v6.2: 도감 · 기록 알약 + 오른쪽 검색 원).
 * 검색 칸은 검색 탭 헤더에 있다.
 */
export default function TabsLayout() {
  return (
    <View style={{ flex: 1 }}>
      <NativeTabs hidden>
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
        <NativeTabs.Trigger name="search">
          <NativeTabs.Trigger.Icon
            sf="magnifyingglass"
            src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="search" />}
          />
          <NativeTabs.Trigger.Label>검색</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      <GlassTabBar />
    </View>
  );
}

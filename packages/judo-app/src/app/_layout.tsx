import React, { useEffect } from 'react';
import { Pressable, Text, useColorScheme } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PreferencesProvider } from '@/context/PreferencesContext';
import { MiniPlayerBar } from '@/components/MiniPlayerBar';
import { DARK_COLORS, LIGHT_COLORS } from '@/theme/colors';

/**
 * v5 루트 스택. 맨 아래에 2+1 네이티브 탭 `(tabs)`(도감 · 기록 · 검색)이 있고,
 * 상세·모달·시트는 모두 이 스택 위로 올라온다.
 * 주의: formSheet + sheetAllowedDetents + headerShown: true 조합은 iOS 26에서 본문이 비어 보인다.
 * 네이티브 헤더가 필요한 모달은 presentation: 'modal'로, 그래버 시트는 headerShown: false로 띄운다.
 */
export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  const canvas = colors.isDark ? colors.bg : colors.surface;

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(canvas);
  }, [canvas]);

  const doneButton = () => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="완료"
      hitSlop={10}
      onPress={() => router.back()}
    >
      <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '600' }}>완료</Text>
    </Pressable>
  );

  const closeButton = () => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="닫기"
      hitSlop={10}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    >
      <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '600' }}>닫기</Text>
    </Pressable>
  );

  const solidHeader = {
    headerTransparent: false,
    headerStyle: { backgroundColor: canvas },
    headerShadowVisible: false,
  } as const;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: canvas }}>
      <SafeAreaProvider>
        <PreferencesProvider>
          <StatusBar style={colors.isDark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerTransparent: true,
              headerTintColor: colors.accent,
              headerTitleStyle: { color: colors.text, fontWeight: '700' },
              headerLargeTitleStyle: { color: colors.text, fontWeight: '800' },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: canvas },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="technique/[id]"
              options={{
                title: '',
                headerBackTitle: '도감',
                headerTransparent: true,
              }}
            />
            <Stack.Screen
              name="player/[id]"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                headerShadowVisible: false,
                headerStyle: { backgroundColor: canvas },
                contentStyle: { backgroundColor: canvas },
                title: '',
              }}
            />
            <Stack.Screen
              name="basics"
              options={{ title: '기초', headerBackTitle: '도감', ...solidHeader }}
            />
            <Stack.Screen
              name="confusables"
              options={{ title: '헷갈리는 기술', headerBackTitle: '도감', ...solidHeader }}
            />
            <Stack.Screen
              name="compare/index"
              options={{
                title: '기술 비교',
                headerBackTitle: '뒤로',
                headerTransparent: true,
              }}
            />
            <Stack.Screen
              name="glossary"
              options={{ title: '용어', headerBackTitle: '도감', ...solidHeader }}
            />
            <Stack.Screen
              name="playlist/[id]"
              options={{ title: '연결 세트', headerBackTitle: '도감', ...solidHeader }}
            />
            <Stack.Screen
              name="add-to-playlist"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.65, 0.9],
                sheetGrabberVisible: true,
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="term/[id]"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.45, 0.78],
                sheetGrabberVisible: true,
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="log-day"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                headerShadowVisible: false,
                headerStyle: { backgroundColor: canvas },
                contentStyle: { backgroundColor: canvas },
                title: '도장 기록',
              }}
            />
            <Stack.Screen
              name="pick-technique"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.85],
                sheetGrabberVisible: true,
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="technique-info"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                headerShadowVisible: false,
                title: '안전 · 참고 출처',
                headerStyle: { backgroundColor: canvas },
                contentStyle: { backgroundColor: canvas },
                headerRight: doneButton,
              }}
            />
            <Stack.Screen
              name="import-set"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                headerShadowVisible: false,
                title: '연결 세트 받기',
                headerStyle: { backgroundColor: canvas },
                contentStyle: { backgroundColor: canvas },
                headerRight: closeButton,
              }}
            />
            <Stack.Screen
              name="share-set"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                headerShadowVisible: false,
                title: '공유',
                headerStyle: { backgroundColor: canvas },
                contentStyle: { backgroundColor: canvas },
                headerRight: closeButton,
              }}
            />
            <Stack.Screen
              name="settings"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                headerShadowVisible: false,
                title: '설정',
                headerStyle: { backgroundColor: colors.bg },
                contentStyle: { backgroundColor: colors.bg },
                headerRight: doneButton,
              }}
            />
          </Stack>
          {/* 둘러보기 화면에서만 뜨는 「지금 보던 기술」 미니 플레이어 (WebView 없음) */}
          <MiniPlayerBar />
        </PreferencesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

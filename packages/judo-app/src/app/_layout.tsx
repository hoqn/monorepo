import React, { useEffect } from 'react';
import { Pressable, Text, useColorScheme } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PreferencesProvider } from '@/context/PreferencesContext';
import { DARK_COLORS, LIGHT_COLORS } from '@/theme/colors';

export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  const canvas = colors.isDark ? colors.bg : colors.surface;

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(canvas);
  }, [canvas]);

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
              headerShadowVisible: false,
              contentStyle: { backgroundColor: canvas },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="category/[slug]"
              options={{
                title: '',
                headerBackTitle: '기술',
              }}
            />
            <Stack.Screen
              name="technique/[id]"
              options={{
                title: '',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="compare/index"
              options={{
                title: '기술 비교',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="flow/index"
              options={{
                title: '연결·되치기 흐름',
                headerBackTitle: '기술',
              }}
            />
            <Stack.Screen
              name="flow/[id]"
              options={{
                title: '',
                headerBackTitle: '뒤로',
              }}
            />
            <Stack.Screen
              name="tracks/index"
              options={{
                title: '학습 트랙',
                headerBackTitle: '기술',
              }}
            />
            <Stack.Screen
              name="tracks/[slug]"
              options={{
                title: '',
                headerBackTitle: '트랙',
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
              name="pick-technique"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.85],
                sheetGrabberVisible: true,
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="clip-modal"
              options={{
                presentation: 'modal',
                // P0: formSheet + detents + 네이티브 헤더 조합은 react-native-screens ~4.31에서
                // 본문이 그려지지 않는다. settings와 같은 modal + 네이티브 헤더로 띄운다.
                headerShown: true,
                headerTransparent: false,
                headerShadowVisible: false,
                title: '참고 영상 추가',
                headerStyle: { backgroundColor: canvas },
                contentStyle: { backgroundColor: canvas },
                headerTintColor: colors.accent,
                headerTitleStyle: { color: colors.text, fontWeight: '700' },
              }}
            />
            <Stack.Screen
              name="settings"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                title: '설정',
                headerStyle: { backgroundColor: colors.bg },
                contentStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.accent,
                headerTitleStyle: { color: colors.text, fontWeight: '700' },
                headerShadowVisible: false,
                headerRight: () => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="완료"
                    hitSlop={10}
                    onPress={() => router.back()}
                  >
                    <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '600' }}>
                      완료
                    </Text>
                  </Pressable>
                ),
              }}
            />
          </Stack>
        </PreferencesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

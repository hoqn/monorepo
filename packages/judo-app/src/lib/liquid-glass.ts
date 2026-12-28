import { useEffect, useState } from 'react';
import { AccessibilityInfo, DynamicColorIOS, Platform, type OpaqueColorValue } from 'react-native';
import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from '@/theme/colors';

function detectLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    // 둘 다 봐야 한다: 앱이 Liquid Glass로 빌드됐는지 + 이 기기에 API가 실제로 있는지
    // (일부 iOS 26 베타는 API가 없어 GlassView가 죽는다: expo/expo#40911)
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
}

/**
 * iOS 26 Liquid Glass를 쓸 수 있는지 (앱 실행 중에는 바뀌지 않는다).
 * false면 iOS 26 미만 · Android · 호환 모드이므로 미니 플레이어는 예전 불투명 막대로 그린다.
 */
export const LIQUID_GLASS = detectLiquidGlass();

let cachedReduceTransparency = false;
let subscribed = false;
const listeners = new Set<(value: boolean) => void>();

function ensureSubscribed() {
  if (subscribed) return;
  subscribed = true;
  void AccessibilityInfo.isReduceTransparencyEnabled()
    .then((enabled) => {
      cachedReduceTransparency = enabled;
      listeners.forEach((cb) => cb(enabled));
    })
    .catch(() => {
      // 조회할 수 없는 환경에서는 기본값(false)을 쓴다.
    });
  AccessibilityInfo.addEventListener('reduceTransparencyChanged', (enabled) => {
    cachedReduceTransparency = enabled;
    listeners.forEach((cb) => cb(enabled));
  });
}

/** 시스템 「투명도 줄이기」 설정 (앱 전체에서 구독 하나를 나눠 쓴다) */
export function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(cachedReduceTransparency);
  useEffect(() => {
    ensureSubscribed();
    listeners.add(setReduced);
    setReduced(cachedReduceTransparency);
    return () => {
      listeners.delete(setReduced);
    };
  }, []);
  return reduced;
}

/** 미니 플레이어 줄 안의 글자 · 아이콘 색 */
type InkColor = string | OpaqueColorValue;

export interface MiniPlayerInk {
  text: InkColor;
  textSecondary: InkColor;
  textTertiary: InkColor;
  accent: InkColor;
  /** 탭 막대에서 고른 칸의 알약 채움 */
  accentSoft: InkColor;
}

function dynamicInk(key: keyof Omit<ThemeColors, 'isDark'>): InkColor {
  return DynamicColorIOS({
    light: LIGHT_COLORS[key] as string,
    dark: DARK_COLORS[key] as string,
  }) as OpaqueColorValue;
}

/**
 * 유리 위 글자색. 유리는 뒤에 깔린 화면이 밝은지 어두운지에 따라 스스로 밝기를 뒤집는데
 * 알려 주는 콜백이 없으므로, 앱 테마가 아니라 그 뷰의 trait를 따르는 DynamicColorIOS를 쓴다.
 */
export const GLASS_INK: MiniPlayerInk | null = LIQUID_GLASS
  ? {
      text: dynamicInk('text'),
      textSecondary: dynamicInk('textSecondary'),
      textTertiary: dynamicInk('textTertiary'),
      accent: dynamicInk('accent'),
      accentSoft: dynamicInk('accentSoft'),
    }
  : null;

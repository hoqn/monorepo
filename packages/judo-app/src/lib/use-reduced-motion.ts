import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

let cachedValue = false;
let initialized = false;
const listeners = new Set<(value: boolean) => void>();

function ensureSubscribed() {
  if (initialized) return;
  initialized = true;

  void AccessibilityInfo.isReduceMotionEnabled()
    .then((enabled) => {
      cachedValue = enabled;
      listeners.forEach((cb) => cb(enabled));
    })
    .catch(() => {
      // 일부 테스트/구형 환경에서 조회 실패 시 기본값(false) 유지
    });

  AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
    cachedValue = enabled;
    listeners.forEach((cb) => cb(enabled));
  });
}

/**
 * 시스템 "동작 줄이기" 설정을 앱 전체 단일 구독으로 공유한다.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(cachedValue);

  useEffect(() => {
    ensureSubscribed();
    listeners.add(setReduced);
    setReduced(cachedValue);
    return () => {
      listeners.delete(setReduced);
    };
  }, []);

  return reduced;
}

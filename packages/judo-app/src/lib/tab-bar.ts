import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreferences } from '@/context/PreferencesContext';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { tabContentBottomPadding } from '@/lib/tab-bar-geometry';

export {
  BOTTOM_BAR_SIDE,
  MINI_PLAYER_GAP,
  MINI_PLAYER_HEIGHT,
  SEARCH_BUTTON_GAP,
  SEARCH_BUTTON_SIZE,
  TAB_BAR_HEIGHT,
  miniPlayerTabBottom,
  tabBarBottom,
  tabCapsuleWidth,
  tabContentBottomPadding,
} from '@/lib/tab-bar-geometry';

export function useTabContentBottomPadding(): number {
  const insets = useSafeAreaInsets();
  const { hasNowPlaying } = usePreferences();
  return tabContentBottomPadding(insets.bottom, hasNowPlaying);
}

export type TabName = 'index' | 'log' | 'search';

const reselectListeners = new Map<TabName, Set<() => void>>();

/** 이미 보고 있는 탭을 다시 누르면 알린다 (시스템 탭 막대의 「맨 위로」를 대신한다) */
export function emitTabReselect(tab: TabName): void {
  reselectListeners.get(tab)?.forEach((cb) => cb());
}

/** 이 탭을 다시 누르면 `onReselect`를 부른다 (보통 목록을 맨 위로 올린다) */
export function useTabReselect(tab: TabName, onReselect: () => void): void {
  const ref = useRef(onReselect);
  ref.current = onReselect;
  useEffect(() => {
    const cb = () => ref.current();
    let set = reselectListeners.get(tab);
    if (!set) {
      set = new Set();
      reselectListeners.set(tab, set);
    }
    set.add(cb);
    return () => {
      set.delete(cb);
    };
  }, [tab]);
}

interface ScrollableToTop {
  scrollTo?: (options: { y: number; animated?: boolean }) => void;
  scrollToOffset?: (options: { offset: number; animated?: boolean }) => void;
}

/**
 * 탭을 다시 누르면 목록을 맨 위로 올린다. 반환한 핸들러를 ScrollView/FlatList에 붙인다.
 * 큰 제목 헤더 + contentInsetAdjustmentBehavior="automatic"에서는 맨 위가 0이 아니라
 * -(헤더 높이)이므로, 사용자가 처음 끌기 전의 쉬는 위치를 기억해 두었다가 그리로 돌아간다.
 * (검색 탭: iPhone 16 -225, SE -186 실측)
 */
export function useScrollToTopOnReselect(tab: TabName, ref: RefObject<ScrollableToTop | null>) {
  const reducedMotion = useReducedMotion();
  const restTopRef = useRef<number | null>(null);
  const draggedRef = useRef(false);

  useTabReselect(tab, () => {
    const target = ref.current;
    if (!target) return;
    const y = restTopRef.current ?? 0;
    if (target.scrollToOffset) target.scrollToOffset({ offset: y, animated: !reducedMotion });
    else target.scrollTo?.({ y, animated: !reducedMotion });
  });

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!draggedRef.current) restTopRef.current = e.nativeEvent.contentOffset.y;
  }, []);
  const onScrollBeginDrag = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!draggedRef.current && restTopRef.current === null) {
      restTopRef.current = e.nativeEvent.contentOffset.y;
    }
    draggedRef.current = true;
  }, []);

  // iOS ScrollView.scrollTo는 contentInset(자동으로 더해지는 헤더 · 큰 제목 여백은 빠진 값)으로 y를 자른다.
  // 그대로 두면 음수 쉬는 위치가 0으로 잘려 첫 줄이 헤더 밑에 숨고, 그 스크롤이 쉬는 위치 기억까지 0 근처로 덮어쓴다.
  return { onScroll, onScrollBeginDrag, scrollEventThrottle: 16, scrollToOverflowEnabled: true } as const;
}

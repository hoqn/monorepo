import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { SETTLE, releaseVelocity as toReleaseVelocity } from '@/lib/motion';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL } from '@/data/techniques';
import { TechniqueThumb } from '@/components/TechniqueThumb';
import { ScalePressable } from '@/components/ScalePressable';
import {
  ROW_GAP,
  ROW_HEIGHT,
  ROW_STRIDE,
  computeDragTargetIndex,
  computeSiblingOffset,
  rubberBandDragDy,
} from '@/lib/drag-reorder';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import type { Technique } from '@/types';

export {
  ROW_GAP,
  ROW_HEIGHT,
  ROW_STRIDE,
  computeDragTargetIndex,
  computeSiblingOffset,
} from '@/lib/drag-reorder';

/** 임계 감쇠(ζ ≈ 1) 스프링: 오버슈트 없이 붙고, 중간에 다시 잡혀도 자연스럽다. */
const SPRING = { ...SETTLE, useNativeDriver: true } as const;
const LIFT_SCALE = 1.025;

/** 두 번째 손가락이 닿은 상태인지 (핀치 등) */
function isSingleTouch(e: GestureResponderEvent): boolean {
  return (e.nativeEvent.touches?.length ?? 1) <= 1;
}

export interface DraggableComboItem {
  technique: Technique;
  /** 세트(techniqueIds) 안의 원래 위치 */
  index: number;
}

interface DraggableComboListProps {
  items: readonly DraggableComboItem[];
  /** 세트 위치 기준 from → to */
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (techniqueId: string) => void;
  /** 끄는 동안 바깥 ScrollView 스크롤을 멈추게 한다 */
  onDragStateChange?: (dragging: boolean) => void;
}

interface HandleCallbacks {
  onGrant: () => void;
  onMove: (dy: number) => void;
  /** 손을 뗄 때 세로 속도 (pt/ms, PanResponder `vy`) */
  onEnd: (vy: number) => void;
}

/**
 * 손잡이(≡) 하나. PanResponder는 행마다 한 번만 만들고, 최신 콜백은 ref로 읽는다
 * (끄는 도중 다시 만들면 gestureState가 초기화되어 손가락을 놓친다).
 */
function DragHandle({
  callbacks,
  label,
  canMoveUp,
  canMoveDown,
  positionText,
  onMoveUp,
  onMoveDown,
}: {
  callbacks: HandleCallbacks;
  label: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  positionText: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const colors = useThemeColors();
  const latest = useRef(callbacks);
  latest.current = callbacks;

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: (e) => isSingleTouch(e),
      onMoveShouldSetPanResponderCapture: (e) => isSingleTouch(e),
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => latest.current.onGrant(),
      onPanResponderMove: (e, g: PanResponderGestureState) => {
        // 두 번째 손가락이 닿으면 제스처 중심이 튀므로 그 이동은 무시한다.
        if (!isSingleTouch(e)) return;
        latest.current.onMove(g.dy);
      },
      onPanResponderRelease: (_e, g: PanResponderGestureState) => latest.current.onEnd(g.vy),
      onPanResponderTerminate: (_e, g: PanResponderGestureState) => latest.current.onEnd(g.vy),
    }),
  ).current;

  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment' && canMoveUp) onMoveUp();
    else if (e.nativeEvent.actionName === 'decrement' && canMoveDown) onMoveDown();
  };

  return (
    <View
      {...responder.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityHint="위아래로 끌어 순서를 바꿔요"
      accessibilityValue={{ text: positionText }}
      accessibilityActions={[
        { name: 'increment', label: '위로 이동' },
        { name: 'decrement', label: '아래로 이동' },
      ]}
      onAccessibilityAction={onAccessibilityAction}
      hitSlop={{ top: 0, bottom: 0, left: 6, right: 0 }}
      style={styles.handle}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name="reorder-three-outline" size={24} color={colors.t2} />
      </View>
    </View>
  );
}

/**
 * 편집 모드 연결 세트 목록: 왼쪽 빼기(−), 오른쪽 손잡이(≡)로 1:1 끌어 순서 바꾸기.
 * - 손가락은 dragY로 그대로 따라오고, 처음·끝 너머는 고무줄 저항
 * - 칸을 넘을 때마다 선택 햅틱 (들어 올릴 때는 진동 없음) + 이웃 행이 임계 감쇠 스프링으로 비켜 섬
 * - 놓으면 손가락 속도를 이어받은 임계 감쇠 스프링으로 칸에 안착한 뒤 순서를 확정한다
 * - 끄는 동안 번호(01..)가 놓일 자리 기준으로 실시간으로 바뀐다
 * - 동작 줄이기에서는 확대·스프링 없이 즉시 위치만 바꾼다
 */
export function DraggableComboList({
  items,
  onReorder,
  onRemove,
  onDragStateChange,
}: DraggableComboListProps) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [liveTargetIndex, setLiveTargetIndex] = useState<number | null>(null);

  const dragY = useRef(new Animated.Value(0)).current;
  const dragScale = useRef(new Animated.Value(1)).current;
  const offsets = useRef(new Map<string, Animated.Value>()).current;
  const fromRef = useRef(-1);
  const targetRef = useRef(-1);
  const draggingRef = useRef(false);
  const pendingResetRef = useRef(false);

  const offsetFor = (id: string) => {
    let v = offsets.get(id);
    if (!v) {
      v = new Animated.Value(0);
      offsets.set(id, v);
    }
    return v;
  };

  const resetOffsets = useCallback(() => {
    offsets.forEach((v) => {
      v.stopAnimation();
      v.setValue(0);
    });
    dragY.setValue(0);
  }, [dragY, offsets]);

  // 새 순서가 화면에 반영되는 바로 그 커밋에서 비켜 선 거리를 0으로 되돌려 한 프레임도 튀지 않게 한다.
  useLayoutEffect(() => {
    if (!pendingResetRef.current) return;
    pendingResetRef.current = false;
    resetOffsets();
  }, [items, activeIndex, resetOffsets]);

  const count = items.length;

  const handleGrant = (i: number) => {
    if (draggingRef.current) return;
    draggingRef.current = true;
    onDragStateChange?.(true);
    // 들어 올릴 때는 진동하지 않는다: 햅틱은 칸을 넘을 때(selection)만 (v3 햅틱 규칙)
    fromRef.current = i;
    targetRef.current = i;
    setLiveTargetIndex(i);
    dragY.stopAnimation();
    dragY.setValue(0);
    setActiveIndex(i);
    dragScale.stopAnimation();
    if (reducedMotion) dragScale.setValue(1);
    else Animated.spring(dragScale, { toValue: LIFT_SCALE, ...SPRING }).start();
  };

  const handleMove = (dy: number) => {
    if (!draggingRef.current) return;
    const from = fromRef.current;
    const clampedDy = rubberBandDragDy(dy, from, count);
    dragY.setValue(clampedDy);
    const next = computeDragTargetIndex(from, clampedDy, count);
    if (next === targetRef.current) return;
    targetRef.current = next;
    setLiveTargetIndex(next);
    void Haptics.selectionAsync();
    items.forEach((item, i) => {
      if (i === from) return;
      const v = offsetFor(item.technique.id);
      const toValue = computeSiblingOffset(i, from, next);
      v.stopAnimation();
      if (reducedMotion) v.setValue(toValue);
      else Animated.spring(v, { toValue, ...SPRING }).start();
    });
  };

  const handleEnd = (vy: number) => {
    if (!draggingRef.current) return;
    const from = fromRef.current;
    const finalTarget = targetRef.current;
    const destY = (finalTarget - from) * ROW_STRIDE;

    const commit = () => {
      draggingRef.current = false;
      fromRef.current = -1;
      targetRef.current = -1;
      const fromItem = items[from];
      const toItem = items[finalTarget];
      if (finalTarget !== from && fromItem && toItem) {
        // 다음 커밋(새 순서)의 layout effect에서 오프셋을 0으로 되돌린다.
        pendingResetRef.current = true;
        onReorder(fromItem.index, toItem.index);
      } else {
        resetOffsets();
      }
      setActiveIndex(null);
      setLiveTargetIndex(null);
      onDragStateChange?.(false);
    };

    dragY.stopAnimation();
    dragScale.stopAnimation();
    if (reducedMotion) {
      dragY.setValue(destY);
      dragScale.setValue(1);
      commit();
      return;
    }
    // 손가락 속도(pt/ms)를 pt/s로 넘겨받되, 튕겨 나가지 않게 묶는다
    const releaseVelocity = toReleaseVelocity(vy);
    Animated.parallel([
      Animated.spring(dragY, { toValue: destY, velocity: releaseVelocity, ...SPRING }),
      Animated.spring(dragScale, { toValue: 1, ...SPRING }),
    ]).start(commit);
  };

  /** 끄는 동안 각 행이 놓일 자리 기준 번호 (1부터) */
  const displayNumber = (i: number): number => {
    if (activeIndex === null || liveTargetIndex === null) return i + 1;
    const from = activeIndex;
    const target = liveTargetIndex;
    if (i === from) return target + 1;
    if (from < target && i > from && i <= target) return i;
    if (from > target && i >= target && i < from) return i + 2;
    return i + 1;
  };

  const moveByOne = (i: number, delta: -1 | 1) => {
    const fromItem = items[i];
    const toItem = items[i + delta];
    if (!fromItem || !toItem || draggingRef.current) return;
    void Haptics.selectionAsync();
    onReorder(fromItem.index, toItem.index);
  };

  return (
    <View style={styles.list}>
      {items.map(({ technique }, i) => {
        const active = activeIndex === i;
        const shownNumber = displayNumber(i);
        const transform = active
          ? [{ translateY: dragY }, { scale: dragScale }]
          : [{ translateY: offsetFor(technique.id) }];
        return (
          <Animated.View
            key={technique.id}
            style={[styles.row, { zIndex: active ? 20 : 0, transform }]}
          >
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={`${technique.ko} 세트에서 빼기`}
              disabled={activeIndex !== null}
              onPress={() => onRemove(technique.id)}
              contentStyle={styles.removeBtn}
            >
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {/* 빼기는 되돌릴 수 있는 편집이라 빨강을 쓰지 않는다 (빨강은 안전 안내에만) */}
                <Ionicons name="remove-circle-outline" size={24} color={colors.t2} />
              </View>
            </ScalePressable>
            {/* 그림자는 overflow를 자르지 않는 바깥 래퍼에 둔다. 래퍼는 항상 그려 손잡이가 다시 마운트되지 않게 한다. */}
            <View
              style={[
                styles.cardWrap,
                active
                  ? {
                      backgroundColor: colors.bg,
                      shadowColor: colors.ink,
                      shadowOpacity: colors.isDark ? 0.42 : 0.14,
                      shadowRadius: 12,
                      shadowOffset: { width: 0, height: 6 },
                      elevation: 8,
                    }
                  : null,
              ]}
            >
              {/* 평소에는 상자 없는 줄. 끄는 동안만 바탕색 면과 그림자로 살짝 떠오른다 */}
              <View style={[styles.card, { backgroundColor: active ? colors.bg : 'transparent' }]}>
                <View
                  style={styles.cardMain}
                  accessible
                  accessibilityLabel={`${shownNumber}번째, ${technique.ko}, ${CATEGORY_LABEL[technique.category]}`}
                >
                  <Text style={[styles.num, { color: colors.t2 }]} maxFontSizeMultiplier={1.2}>
                    {shownNumber}
                  </Text>
                  <TechniqueThumb technique={technique} width={72} height={45} />
                  <View style={styles.body}>
                    <Text
                      style={[styles.title, { color: colors.ink }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      {technique.ko}
                    </Text>
                    <Text
                      style={[styles.meta, { color: colors.t2 }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.15}
                    >
                      {CATEGORY_LABEL[technique.category]}
                    </Text>
                  </View>
                </View>
                <DragHandle
                  callbacks={{
                    onGrant: () => handleGrant(i),
                    onMove: handleMove,
                    onEnd: handleEnd,
                  }}
                  label={`${technique.ko} 순서 옮기기`}
                  positionText={`${i + 1}번째, 전체 ${count}개`}
                  canMoveUp={i > 0}
                  canMoveDown={i < count - 1}
                  onMoveUp={() => moveByOne(i, -1)}
                  onMoveDown={() => moveByOne(i, 1)}
                />
              </View>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: ROW_GAP,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  removeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardWrap: {
    flex: 1,
    height: ROW_HEIGHT,
    borderRadius: RADIUS.photo,
    borderCurve: 'continuous',
  },
  card: {
    flex: 1,
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.photo,
    borderCurve: 'continuous',
    paddingLeft: SPACE.sm,
    overflow: 'hidden',
  },
  cardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  num: {
    ...TYPE.body,
    fontVariant: ['tabular-nums'],
    minWidth: 20,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...TYPE.body,
    fontWeight: '600',
  },
  meta: {
    ...TYPE.small,
  },
  handle: {
    width: 44,
    height: ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

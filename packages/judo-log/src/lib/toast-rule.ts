/**
 * 토스트를 화면 이동에 맞춰 닫는 규칙. 앱의 토스트는 모두 `App`의 `notify` 하나로 띄우고, 닫을지는 여기서만 정한다.
 *
 * 정리·복습·계획 만들기 같은 전체 화면 흐름은 아래에 고정 행동 버튼이 있고, 토스트는 그 바로 위에 뜬다(Dock 위 64).
 * 흐름에 들어가면 알리기만 하는 토스트는 닫는다: 앞 화면의 일을 알리는 글이 흐름의 버튼을 가린다.
 * 「되돌리기」 토스트는 종류마다 원래 동작을 지킨다(아래 `closesOnFlowEntry`).
 */
import { FLOW_ROUTES, type Route } from './router';

/**
 * - notice: 알리기만 하는 토스트(누를 것 없음). 오류 토스트도 여기다
 * - record-undo: 기록 고치기·지우기 「되돌리기」. 흐름에서 카드가 바뀌면 옛 값으로 덮으면 안 돼서 흐름에 들어가면 닫는다(10라운드)
 * - question-undo: 「사범님께 물을 것」 질문 지우기·답 없이 빼기·답 지우기 → 「되돌리기」. 질문 하나만 되돌려 흐름과 상관없어 닫지 않는다
 */
export type ToastKind = 'notice' | 'record-undo' | 'question-undo';

type RouteName = Route['name'];

/** 알림은 3초 뒤 저절로 사라진다(복습 흐름 7) */
export const NOTICE_MS = 3000;
/** 되돌리기가 붙은 알림은 8초(PR #54). 답을 지운 알림이 5초 만에 사라져 답을 잃었다(7차 써 보기 1) */
export const UNDO_MS = 8000;

/** 이 종류의 알림이 떠 있는 시간. 되돌리기가 있는 종류는 모두 `UNDO_MS`다. 부르는 쪽이 따로 정하지 않는다 */
export function toastDuration(kind: ToastKind): number {
  return kind === 'notice' ? NOTICE_MS : UNDO_MS;
}

/** 흐름 밖(목적지·시트)에서 흐름으로 들어오는 이동인가. 처음 열 때(`prev` 없음) 흐름 주소면 들어온 것으로 본다 */
export function entersFlow(prev: RouteName | null, next: RouteName): boolean {
  return FLOW_ROUTES.has(next) && (prev === null || !FLOW_ROUTES.has(prev));
}

/** 흐름에 들어가면 닫는 종류인가 */
export function closesOnFlowEntry(kind: ToastKind): boolean {
  return kind !== 'question-undo';
}

/** 이 이동에서 이 토스트를 닫는가. `App`은 열린 토스트마다 이것만 묻는다 */
export function closesOnRouteChange(kind: ToastKind, prev: RouteName | null, next: RouteName): boolean {
  return entersFlow(prev, next) && closesOnFlowEntry(kind);
}

/**
 * 이 화면으로 옮기면서 알림을 띄울까. 흐름(정리·복습·계획)으로 가는 이동이면 띄우지 않는다: 흐름의 아래 버튼을 가리고,
 * 흐름 안에서 옮기는 것(정리 끝 → 바로 복습)은 `closesOnRouteChange`가 닫지 않는다(2026-12-12 결정).
 * 정리 끝 「다음 계획」을 확정하고 바로 복습으로 가면 계획 알림이 없다. 계획 카드가 언제 나오는지는 나중에 화면 문구로 다룬다.
 */
export function showsNoticeGoingTo(next: RouteName): boolean {
  return !FLOW_ROUTES.has(next);
}

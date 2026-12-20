import { useCallback, useEffect, useState } from 'react';
import { toCurrentTechniqueId } from '../data/technique-id-map';
import { MOMENTS, type Moment } from '../types';
import type { Navigation } from './scroll-memory';

/** 계획 만들기를 어디서 열었나. next·easier면 제안 후보로 미리 채운다 */
export type PlanEntry = 'next' | 'easier' | 'redo';

/**
 * 해시 라우터 (설계 3-6). GitHub Pages에는 서버 재작성이 없어서 해시를 쓴다.
 *
 * 주소
 *   #/                이번 주
 *   #/tech            기술
 *   #/tech/:id        기술 상세
 *   #/tech/:id/vs     헷갈리는 기술 나란히 보기 시트(스펙 7-4). 뒤에는 그 기술 상세가 깔린다
 *   #/tech/:id/vs/:with  내가 고른 기술과 나란히 보기(10차 써 보기 1). 같은 시트, 고른 짝
 *   #/tech/:id/pick   「다른 기술과 비교」 기술 고르기 시트. 고르면 위 주소로 바꿔 끼운다(뒤로 가면 상세)
 *   #/tech/basics     기본기 (낙법·예법)
 *   #/tech/glossary   용어
 *   #/log[?date=]     빠른 기록 시트 (날짜를 주면 그날로 기록)
 *   #/log/:id         저장한 기록 고치기(같은 시트). 그 기록이 없으면 화면이 `#/`로 바꾼다
 *   #/checkin         「어제 다녀왔어요?」 시트
 *   #/settings        톱니 시트
 *   #/rhythm          최근 8주 리듬과 쉬는 주 시트(복귀 중에는 「쉬는 주 정하기」)
 *   #/organize        정리 (전체 화면 흐름)
 *   #/organize/:id    그 기록 정리. 정리한 기록이면 「기억 안 나요」로 넘긴 기술만
 *   #/review          복습 (전체 화면 흐름)
 *   #/plan[?moment=&from=]  대련 계획 만들기 (전체 화면 흐름). from=next|easier면 제안 후보로 미리 채운다
 *   #/plan/change     계획 바꾸기 시트(다음 순간으로·한 단계 쉽게·처음부터·문장만 고치기·이번 주는 계획 없이)
 *
 * 옛 judo 사전 앱 주소는 여기서 새 주소로 바꾼다(replace라 뒤로 가기에 남지 않는다).
 *   #/techniques/:id → #/tech/:id   #/techniques → #/tech
 *   #/glossary → #/tech/glossary     #/basics → #/tech/basics   #/quiz → #/tech (퀴즈는 명칭 카드가 대신함)
 *
 * 시트도 주소를 가져서 브라우저 뒤로 가기가 시트를 닫는다.
 */
export type Route =
  | { name: 'week' }
  | { name: 'tech' }
  | { name: 'tech-detail'; id: string }
  | { name: 'tech-compare'; id: string; with?: string }
  | { name: 'tech-pick'; id: string }
  | { name: 'basics' }
  | { name: 'glossary' }
  | { name: 'log'; date?: string }
  | { name: 'log-edit'; id: string }
  | { name: 'checkin' }
  | { name: 'settings' }
  | { name: 'rhythm' }
  | { name: 'organize'; id?: string }
  | { name: 'review' }
  | { name: 'plan'; moment?: Moment; from?: PlanEntry }
  | { name: 'plan-change' };

/** 시트로 열리는 주소. 뒤에는 직전 목적지 화면이 그대로 깔린다. */
export const SHEET_ROUTES = new Set<Route['name']>([
  'log',
  'log-edit',
  'checkin',
  'settings',
  'rhythm',
  'plan-change',
  'tech-compare',
  'tech-pick',
]);
/** Dock 없이 전체 화면을 쓰는 흐름 */
export const FLOW_ROUTES = new Set<Route['name']>(['organize', 'review', 'plan']);

export interface ParsedRoute {
  route: Route;
  /** 주소를 바꿔 써야 하면 새 경로 (옛 주소, 없는 주소) */
  redirect?: string;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function routeToPath(route: Route): string {
  switch (route.name) {
    case 'week':
      return '/';
    case 'tech':
      return '/tech';
    case 'tech-detail':
      return `/tech/${encodeURIComponent(route.id)}`;
    case 'tech-compare':
      return route.with === undefined
        ? `/tech/${encodeURIComponent(route.id)}/vs`
        : `/tech/${encodeURIComponent(route.id)}/vs/${encodeURIComponent(route.with)}`;
    case 'tech-pick':
      return `/tech/${encodeURIComponent(route.id)}/pick`;
    case 'basics':
      return '/tech/basics';
    case 'glossary':
      return '/tech/glossary';
    case 'log':
      return route.date === undefined ? '/log' : `/log?date=${route.date}`;
    case 'log-edit':
      return `/log/${encodeURIComponent(route.id)}`;
    case 'checkin':
      return '/checkin';
    case 'settings':
      return '/settings';
    case 'rhythm':
      return '/rhythm';
    case 'organize':
      return route.id === undefined ? '/organize' : `/organize/${encodeURIComponent(route.id)}`;
    case 'review':
      return '/review';
    case 'plan': {
      const params = new URLSearchParams();
      if (route.moment !== undefined) params.set('moment', route.moment);
      if (route.from !== undefined) params.set('from', route.from);
      const query = params.toString();
      return query === '' ? '/plan' : `/plan?${query}`;
    }
    case 'plan-change':
      return '/plan/change';
  }
}

/**
 * 해시 문자열을 화면으로. `isTechnique`는 기술 ID가 DB에 있는지 묻는다(테스트에서 바꿔 끼우려고 주입).
 */
export function parseHash(hash: string, isTechnique: (id: string) => boolean): ParsedRoute {
  const raw = hash.replace(/^#/, '');
  const [pathPart = '', query = ''] = raw.split('?');
  const path = pathPart === '' ? '/' : pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const segments = path.split('/').filter((s) => s !== '');
  const params = new URLSearchParams(query);

  const to = (route: Route): ParsedRoute => ({ route, redirect: routeToPath(route) });
  const at = (route: Route): ParsedRoute => ({ route });

  const [first, second, ...rest] = segments;
  if (first === 'tech' && second !== undefined && rest.length === 1 && rest[0] === 'vs') {
    const id = toCurrentTechniqueId(decodeURIComponent(second));
    if (!isTechnique(id)) return to({ name: 'tech' });
    return id === decodeURIComponent(second) ? at({ name: 'tech-compare', id }) : to({ name: 'tech-compare', id });
  }
  if (first === 'tech' && second !== undefined && rest.length === 1 && rest[0] === 'pick') {
    const id = toCurrentTechniqueId(decodeURIComponent(second));
    if (!isTechnique(id)) return to({ name: 'tech' });
    return id === decodeURIComponent(second) ? at({ name: 'tech-pick', id }) : to({ name: 'tech-pick', id });
  }
  if (first === 'tech' && second !== undefined && rest.length === 2 && rest[0] === 'vs' && rest[1] !== undefined) {
    const id = toCurrentTechniqueId(decodeURIComponent(second));
    if (!isTechnique(id)) return to({ name: 'tech' });
    const other = toCurrentTechniqueId(decodeURIComponent(rest[1]));
    // 없는 기술이거나 자기 자신이면 상세로
    if (!isTechnique(other) || other === id) return to({ name: 'tech-detail', id });
    const route: Route = { name: 'tech-compare', id, with: other };
    return id === decodeURIComponent(second) && other === decodeURIComponent(rest[1]) ? at(route) : to(route);
  }
  if (rest.length > 0) return to({ name: 'week' });

  switch (first) {
    case undefined:
      return at({ name: 'week' });
    case 'tech': {
      if (second === undefined) return at({ name: 'tech' });
      if (second === 'basics') return at({ name: 'basics' });
      if (second === 'glossary') return at({ name: 'glossary' });
      const id = toCurrentTechniqueId(decodeURIComponent(second));
      if (!isTechnique(id)) return to({ name: 'tech' });
      return id === decodeURIComponent(second) ? at({ name: 'tech-detail', id }) : to({ name: 'tech-detail', id });
    }
    case 'log': {
      if (second !== undefined) return at({ name: 'log-edit', id: decodeURIComponent(second) });
      const date = params.get('date');
      return at(date !== null && DATE_PATTERN.test(date) ? { name: 'log', date } : { name: 'log' });
    }
    case 'plan': {
      if (second === 'change') return at({ name: 'plan-change' });
      if (second !== undefined) return to({ name: 'plan' });
      const moment = params.get('moment');
      const from = params.get('from');
      const route: Route = { name: 'plan' };
      if (moment !== null && (MOMENTS as readonly string[]).includes(moment)) route.moment = moment as Moment;
      if (from === 'next' || from === 'easier' || from === 'redo') route.from = from;
      return at(route);
    }
    case 'organize':
      return at(second === undefined ? { name: 'organize' } : { name: 'organize', id: decodeURIComponent(second) });
    case 'checkin':
    case 'settings':
    case 'rhythm':
    case 'review':
      return second === undefined ? at({ name: first }) : to({ name: first });

    // ── 옛 judo 사전 앱 주소 ──
    case 'techniques': {
      if (second === undefined) return to({ name: 'tech' });
      const id = toCurrentTechniqueId(decodeURIComponent(second));
      return isTechnique(id) ? to({ name: 'tech-detail', id }) : to({ name: 'tech' });
    }
    case 'glossary':
      return to({ name: 'glossary' });
    case 'basics':
      return to({ name: 'basics' });
    case 'quiz':
      return to({ name: 'tech' });

    default:
      return to({ name: 'week' });
  }
}

/**
 * 만든 사람용 화면(검증 데이터)을 보일지. 주소에 `?debug`가 있을 때만(앞 검색 부분이나 해시 뒤 질의 어느 쪽이든, 스펙 8-3)
 */
export function isDebugAddress(search: string, hash: string): boolean {
  const hashQuery = hash.split('?')[1] ?? '';
  return new URLSearchParams(search).has('debug') || new URLSearchParams(hashQuery).has('debug');
}

// ── 브라우저 연결 ──

const ROUTE_EVENT = 'matbak:route';

interface HistoryState {
  /** 앱 안에서 쌓은 깊이. 0이면 뒤로 가기가 앱 밖으로 나간다. */
  depth: number;
  /** 기록 칸 이름. 뒤로 가면 그 칸에서 보던 스크롤 자리로 돌아간다(`lib/scroll-memory.ts`) */
  key?: string;
  /** 이 칸을 쌓을 때 있던 주소(# 뒤). 바꿔 쓰기는 그대로 둔다. 뒤로 단추 이름에 쓴다(`backTargetOf`) */
  prev?: string;
}

const currentPath = () => window.location.hash.replace(/^#/, '');
function currentPrev(): string | undefined {
  const prev = (window.history.state as Partial<HistoryState> | null)?.prev;
  return typeof prev === 'string' ? prev : undefined;
}

/** 지금 칸을 쌓을 때 있던 주소. 처음 연 주소면 null */
export function previousPath(): string | null {
  return currentPrev() ?? null;
}

/**
 * 기술 상세의 뒤로 단추(기술 찾아보기 2차 5). 바로 앞 칸이 **다른 기술**의 상세(또는 그 비교 시트)면 그 기술로
 * (「‹ 업어치기」, 브라우저 뒤로와 같다), 아니면 기술 목록(「‹ 기술」).
 */
export type BackTarget = { kind: 'technique'; id: string } | { kind: 'tech' };
export function backTargetOf(prev: string | null, currentId: string, isTechnique: (id: string) => boolean): BackTarget {
  if (prev === null) return { kind: 'tech' };
  const { route } = parseHash(prev, isTechnique);
  if ((route.name === 'tech-detail' || route.name === 'tech-compare' || route.name === 'tech-pick') && route.id !== currentId) return { kind: 'technique', id: route.id };
  return { kind: 'tech' };
}

function currentDepth(): number {
  const state = window.history.state as Partial<HistoryState> | null;
  return typeof state?.depth === 'number' ? state.depth : 0;
}

let keySeq = 0;
const newKey = () => {
  keySeq += 1;
  return `${Date.now().toString(36)}-${keySeq}`;
};

/** 지금 기록 칸의 이름. 없으면(처음 연 주소) 만들어 붙인다 */
export function currentEntryKey(): string {
  const state = window.history.state as Partial<HistoryState> | null;
  if (typeof state?.key === 'string') return state.key;
  const key = newKey();
  const prev = currentPrev();
  window.history.replaceState({ depth: currentDepth(), key, ...(prev !== undefined ? { prev } : {}) } satisfies HistoryState, '', window.location.href);
  return key;
}

let navigation: Navigation = { seq: 0, kind: 'push' };
/** 마지막 주소 이동(앞으로 쌓기·바꿔 쓰기·뒤로). 스크롤 자리를 정하는 데 쓴다 */
export function lastNavigation(): Navigation {
  return navigation;
}
const noteNavigation = (kind: Navigation['kind']) => {
  navigation = { seq: navigation.seq + 1, kind };
};
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => noteNavigation('pop'));
  window.addEventListener('hashchange', () => {
    // 주소창에서 바꾼 것(앱이 쌓지 않은 칸)은 앞으로 가는 이동이다. popstate 뒤에 오는 hashchange는 이미 셌다
    if (typeof (window.history.state as Partial<HistoryState> | null)?.key !== 'string') noteNavigation('push');
  });
}

export function navigate(path: string, options: { replace?: boolean } = {}): void {
  const url = `${window.location.pathname}${window.location.search}#${path}`;
  if (options.replace === true) {
    // 같은 칸을 새 화면으로 바꿔 쓴다. 맨 위에서 연다(앞으로 가는 이동)
    const prev = currentPrev();
    window.history.replaceState(
      { depth: currentDepth(), key: currentEntryKey(), ...(prev !== undefined ? { prev } : {}) } satisfies HistoryState,
      '',
      url,
    );
    noteNavigation('replace');
  } else {
    window.history.pushState({ depth: currentDepth() + 1, key: newKey(), prev: currentPath() } satisfies HistoryState, '', url);
    noteNavigation('push');
  }
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/**
 * 시트·흐름을 닫는다. 앱 안에서 연 것이면 브라우저 뒤로 가기와 같고,
 * 주소로 바로 들어온 경우(깊이 0)에는 `fallback`으로 바꿔 쓴다.
 */
export function goBack(fallback: string): void {
  if (currentDepth() > 0) window.history.back();
  else navigate(fallback, { replace: true });
}

export function useHashRoute(isTechnique: (id: string) => boolean): Route {
  const resolve = useCallback(() => {
    const parsed = parseHash(window.location.hash, isTechnique);
    if (parsed.redirect !== undefined && parsed.redirect !== window.location.hash.replace(/^#/, '')) {
      navigate(parsed.redirect, { replace: true });
    }
    return parsed.route;
  }, [isTechnique]);

  const [route, setRoute] = useState<Route>(resolve);

  useEffect(() => {
    const update = () => setRoute(resolve());
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    window.addEventListener(ROUTE_EVENT, update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
      window.removeEventListener(ROUTE_EVENT, update);
    };
  }, [resolve]);

  return route;
}

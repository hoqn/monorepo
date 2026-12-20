import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { HStack } from '@astryxdesign/core/HStack';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { TextInput } from '@astryxdesign/core/TextInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { useToast, type ToastOptions } from '@astryxdesign/core/Toast';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';

import type { Card, OrganizeDraft, OrganizeEntry, Session, SparringPlan } from './types';
import { useAppState } from './lib/use-app-state';
import { reflectPlanOf } from './lib/plan-loop';
import { firstWeekStage } from './lib/first-week';
import {
  firstReviewDate,
  madeKindsLine,
  draftFor,
  organizeCount,
  organizedCopy,
  previewEndTitle,
  organizeOrder,
  organizeTargetOf,
  organizeWork,
} from './lib/organize';
import { lossOf, type RecordSnapshot } from './lib/records';
import {
  answerSavedToast,
  planSavedToast,
  queueOptionsOf,
  repeatInReview,
  reviewDone,
  reviewNow,
} from './lib/review-state';
import { startOfWeek, todayISO } from './lib/date';
import {
  isFirstBack,
  isLastWeekOpen,
  canOpenRhythm,
  isRestWeek,
  isReturnMode,
  isReturnWeek,
  restCandidates,
  rhythmLabel,
  rhythmOf,
} from './lib/rhythm';
import { downloadBackup } from './lib/backup';
import { withJosa } from './lib/josa';
import { dockLabelWidthFor, estimateOrganizeMinutes, planDock, type PrimaryAction } from './lib/primary-action';
import {
  FLOW_ROUTES,
  SHEET_ROUTES,
  backTargetOf,
  goBack,
  isDebugAddress,
  navigate,
  previousPath,
  routeToPath,
  useHashRoute,
  type Route,
} from './lib/router';
import { closesOnRouteChange, toastDuration, type ToastKind } from './lib/toast-rule';
import { byId } from './data/techniques';
import { pickCandidates } from './lib/compare-pick';
import {
  answeredQuestions,
  answerWithText,
  isQueued,
  newestFirst,
  openQuestions,
  skippedQuestions,
} from './lib/questions';
import { dismissOn, dojoDayOf, isDismissedOn } from './lib/dojo-day';
import { mirrorOpenQuestionCount } from './lib/question-mirror';
import { isOpenQuestionsHash, OPEN_QUESTIONS_MESSAGE, OPEN_QUESTIONS_PATH, usePushNotice } from './lib/push';
import { GearIcon } from './components/GearIcon';
import { FlowEntryContext, Reveal } from './components/Motion';
import { useScreenScroll } from './components/ScrollMemory';
import { matbakTheme } from './theme';
import { ASTRYX_KO } from './data/astryx-ko';
import ThisWeek from './screens/ThisWeek';
import Tech, { openCoreViewNext } from './screens/Tech';
import FirstTimeCard from './screens/FirstTimeCard';
import Detail, { preloadGuide } from './screens/Detail';
import Basics from './screens/Basics';
import Glossary, { openTermNext } from './screens/Glossary';
import Review from './screens/Review';
import Organize from './screens/Organize';
import Handoff from './screens/Handoff';
import CardPreview from './screens/CardPreview';
import QuickLog from './screens/QuickLog';
import CheckinSheet from './screens/CheckinSheet';
import RhythmSheet from './screens/RhythmSheet';
import SettingsSheet from './screens/SettingsSheet';
import FlowFrame, { FlowNoticeContext, type FlowNotice } from './screens/FlowFrame';
import PlanCard from './screens/PlanCard';
import PlanChangeSheet from './screens/PlanChangeSheet';
import PlanReflect from './screens/PlanReflect';
import QuestionSheet, { type QuestionSheetTarget } from './screens/QuestionSheet';
import AnswerSheet, { type AnswerSheetTarget } from './screens/AnswerSheet';
import AnsweredSheet from './screens/AnsweredSheet';
import {
  BLANK,
  answerFor,
  asksPlanAnswer,
  assembleSentence,
  easierSuggestion,
  evaluatePlan,
  isPlanOffWeek,
  isSuggestionVisible,
  lastCheckLine,
  loopClosedCount,
  nextSuggestion,
  planForSession,
  savedReachLine,
  savedToast,
  selectActivePlan,
  suggestContext,
  suggestFrom,
  verdictCopy,
} from './lib/plan';
import type { PlanContent } from './types';

// 계획 만들기는 가이드 원본(신호·힘 줄 곳·질문)을 쓰므로 그 덩어리와 함께 지연 로딩한다(첫 화면 번들 밖).
const PlanBuilder = lazy(() => import('./screens/PlanBuilder'));

/** 빈 칸 없이 조립되는 후보면 그 문장, 아니면 null(시트에는 순간 이름이 대신 보인다) */
function completeSentence(content: PlanContent | undefined): string | null {
  if (content === undefined) return null;
  const sentence = assembleSentence(content);
  return sentence.includes(BLANK) ? null : sentence;
}

const isTechnique = (id: string) => byId(id) !== undefined;

/**
 * 토스트는 하나만(스펙 2). 새 토스트가 뜨면 앞의 것을 바꾼다.
 * 화면 위쪽, 머리(제목 줄) 바로 아래에 띄운다(복습 흐름 7). 전에는 Dock 위였는데 아래쪽 「내 메모」 칸과 입력 중인 글을 가렸다.
 * `TOAST_TOP`은 제목 줄 높이(375에서 60px)에서 Astryx 토스트 바깥 여백(16px)을 뺀 값이라 알림 위 끝이 머리 아래 4px에 선다
 * (`scripts/shoot-review-flow.mjs`가 머리·「내 메모」 글과의 겹침을 잰다).
 */
const TOAST_TOP = 48;
const TOAST_LAYER = { maxVisible: 1, position: 'topEnd', inset: { top: TOAST_TOP } } as const;
/** 기록 지우기·고치기 「되돌리기」 토스트. 같은 ID라 늘 하나 */
const RECORD_UNDO_TOAST = 'record-undo';

/**
 * 화면 위 제목. 현재 위치를 알려 주는 유일한 표시다(Dock에는 「반대편으로 가는 버튼」만 있다).
 * 기술 안쪽 화면(상세·기본기·용어)은 제목 자리에 「‹ 기술」 뒤로 가기를 둔다. 본문 첫 줄이 그 화면의 제목이라
 * 같은 이름을 위아래로 두 번 쓰지 않는다(3라운드).
 */
function headingOf(route: Route): string {
  switch (route.name) {
    case 'tech':
    case 'tech-detail':
    case 'basics':
    case 'glossary':
      return '기술';
    default:
      return '이번 주';
  }
}

/** 기술 상세(또는 그 비교 시트)면 그 기술 ID */
function shownDetailId(route: Route): string | null {
  return route.name === 'tech-detail' || route.name === 'tech-compare' || route.name === 'tech-pick' ? route.id : null;
}

function isTechSubpage(route: Route): boolean {
  return route.name === 'tech-detail' || route.name === 'basics' || route.name === 'glossary';
}

function isTechDestination(route: Route): boolean {
  return route.name === 'tech' || route.name === 'tech-detail' || route.name === 'basics' || route.name === 'glossary';
}

export default function App() {
  return (
    // Astryx가 직접 쓰는 문구(펼치기·접기, 지우기, 알림 닫기 등 화면 낭독기 이름)도 한국어로(5라운드).
    // 카탈로그 전체(62KB, 대부분 번역가용 설명)를 싣지 않고 쓰는 문구만 뽑아 둔다(scripts/astryx-ko.mjs).
    <InternationalizationProvider locale="ko-KR" overrides={{ 'ko-KR': ASTRYX_KO }}>
      <Theme theme={matbakTheme}>
        {/* useToast는 이 Provider 안쪽(Shell)에서 부른다. 같은 컴포넌트에서 부르면 안 된다. */}
        <LayerProvider toast={TOAST_LAYER}>
          <Shell />
        </LayerProvider>
      </Theme>
    </InternationalizationProvider>
  );
}

function Shell() {
  const app = useAppState();
  const { state, pendingSessions, recentTechniqueIds } = app;
  const route = useHashRoute(isTechnique);
  const toast = useToast();
  const today = todayISO();

  const [query, setQuery] = useState('');
  /**
   * 흐름(복습·정리)에서 기술 상세로 잠깐 나갔는가(스펙 7-1). 상세의 뒤로 가기 이름을 「복습」「정리」로 바꾸고,
   * 복습이면 돌아왔을 때 그 카드의 답을 연 채로 둔다(카드 ID). 흐름으로 돌아오거나 다른 목적지로 가면 지운다.
   */
  const [detailFrom, setDetailFrom] = useState<{ flow: 'review' | 'organize'; cardId?: string } | null>(null);
  /**
   * 정리 흐름에서 방금 끝낸 기록. 기술 정리 → (빠른 기록에서 답하지 않은 계획이 있으면) RP 대련 돌아보기 → 정리 끝(Handoff).
   * 다음 계획은 정리 흐름에서 고르지 않는다. 이번 주 계획 카드와 Dock 순위 4에서 따로 고른다(스펙 8-2).
   */
  const [organized, setOrganized] = useState<{
    session: Session;
    made: number;
    /** 새로 생긴 카드(종류 한 줄 「내 문장 1장 · 단계 1장」) */
    madeCards: Card[];
    /** 메모를 쓴 기술(건너뛴 것은 빼고) */
    memoTechniqueIds: string[];
    step: 'reflect' | 'after';
    /** 정리한 기술 수(건너뛴 것 포함). 돌아보기의 진행 「정리 3 / 3」 */
    steps: number;
    /** 물을 대련 돌아보기(`reflectPlanOf`). 정리를 끝낸 순간에 정해 두고 바꾸지 않는다 */
    reflectPlan?: SparringPlan;
    /** 「건너뛴 기술 적기」(#/organize/:id)로 들어왔는가. 끝나면 돌아보기 없이 정리 끝으로(스펙 2) */
    isLater?: boolean;
    /** 정리 끝에서 「오늘 만든 카드 N장 보기」를 눌렀다(9차 써 보기 3). 평가·일정 없이 넘겨 본다 */
    isPreviewing?: boolean;
  } | null>(null);
  /**
   * 오늘 정리로 만든 카드 ID(만든 순서). 「오늘 만든 카드 N장 보기」가 쓴다. 건너뛰며 당긴 카드도 `organizedAt`이 오늘이라
   * 카드 값으로는 가를 수 없어 만들 때 모아 둔다. 날이 바뀌면 비운다. 화면 값이라 저장하지 않는다(새로 열면 그 정리 끝 화면도 없다)
   */
  const [madeToday, setMadeToday] = useState<{ date: string; ids: string[] }>({ date: '', ids: [] });
  /**
   * 저장 화면(8차 써 보기 1). 빠른 기록을 저장하면 시트가 닫히지 않고 「오늘 배운 ○○, 지금 정리할까요?」로 바뀐다.
   * 정리할 것이 없는 기록(다녀온 것만)은 전처럼 알림만. 시트를 다시 열 때 비운다(닫히는 동안 앞 화면이 비치지 않게)
   */
  const [justSaved, setJustSaved] = useState<{ session: Session; note: string | null } | null>(null);
  const [lastRouteName, setLastRouteName] = useState(route.name);
  if (lastRouteName !== route.name) {
    setLastRouteName(route.name);
    if (route.name === 'log' && justSaved !== null) setJustSaved(null);
  }
  /** 「지금 정리하기」로 고른 기록. 정리 순서 맨 앞(`organizeOrder`). 그 기록을 정리하면 저절로 빠진다 */
  const [organizeLeadId, setOrganizeLeadId] = useState<string | null>(null);
  /** 화면 폭. Dock 「정리하기 · 오늘 · 어깨로메치기」가 안 들어가면 줄인다(`organizeDockLabel`) */
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  /** 정리 순서: 방금 고른 기록 → 오늘 기록 → 밀린 지난 기록(8차 써 보기 1) */
  const organizeQueue = useMemo(
    () => organizeOrder(pendingSessions, today, organizeLeadId),
    [pendingSessions, today, organizeLeadId],
  );
  /** 방금 건너뛴 것의 「되돌리기」. 정리 흐름의 다음 행동에서 사라진다. 저장하지 않는다. */
  const [skipNotice, setSkipNotice] = useState<FlowNotice | null>(null);
  useEffect(() => {
    if (route.name !== 'organize') setSkipNotice(null);
  }, [route.name]);

  // 빠른 기록을 연 시각. 같은 날 그 뒤에 만든 계획은 그 수련의 계획이 아니다(설계 8장).
  const logOpenedAt = useRef<string | null>(null);
  const flowEnteredAt = useRef(0);
  const wasFlow = useRef(false);
  if (route.name === 'log' && logOpenedAt.current === null) logOpenedAt.current = new Date().toISOString();
  if (route.name !== 'log') logOpenedAt.current = null;

  // 고치는 기록(#/log/:id)과 따로 정리할 기록(#/organize/:id). 없으면(지운 뒤 뒤로 가기) `#/`로 바꾼다(스펙 2).
  const editing = route.name === 'log-edit' ? state.sessions.find((s) => s.id === route.id) : undefined;
  const organizeTarget =
    route.name === 'organize' && route.id !== undefined ? state.sessions.find((s) => s.id === route.id) : undefined;
  const isMissingRecord =
    (route.name === 'log-edit' && editing === undefined) ||
    (route.name === 'organize' && route.id !== undefined && organizeTarget === undefined && organized === null);
  useEffect(() => {
    if (isMissingRecord) navigate(routeToPath({ name: 'week' }), { replace: true });
  }, [isMissingRecord]);

  /**
   * 앱의 토스트는 모두 이것으로 띄운다. 열린 토스트를 종류와 함께 쥐고, 화면을 옮길 때 닫을지는 `lib/toast-rule.ts`가 정한다.
   * 정리·복습·계획에 들어가면 알림과 기록 「되돌리기」를 닫는다(되돌리기는 그사이 바뀐 카드를 옛 값으로 덮지 않으려고).
   */
  const openToasts = useRef(new Map<number, { kind: ToastKind; dismiss: () => void }>());
  const toastSeq = useRef(0);
  const notify = (options: ToastOptions, kind: ToastKind = 'notice'): (() => void) => {
    toastSeq.current += 1;
    const key = toastSeq.current;
    // 떠 있는 시간은 종류가 정한다(`toastDuration`). 부르는 쪽 값으로 덮지 않는다: 답 지우기만 5초였다(7차 써 보기 1)
    const shown = toast({
      ...options,
      autoHideDuration: toastDuration(kind),
      onHide: (reason) => {
        openToasts.current.delete(key);
        options.onHide?.(reason);
      },
    });
    const dismiss = () => {
      openToasts.current.delete(key);
      if (typeof shown === 'function') shown();
    };
    openToasts.current.set(key, { kind, dismiss });
    return dismiss;
  };
  const prevRouteName = useRef<Route['name'] | null>(null);
  useEffect(() => {
    const prev = prevRouteName.current;
    prevRouteName.current = route.name;
    for (const { kind, dismiss } of [...openToasts.current.values()]) {
      if (closesOnRouteChange(kind, prev, route.name)) dismiss();
    }
  }, [route.name]);
  const showUndo = (body: string, before: RecordSnapshot) => {
    const dismiss = notify(
      {
        body,
        uniqueID: RECORD_UNDO_TOAST,
        endContent: (
          <Button
            label="되돌리기"
            variant="secondary"
            size="lg"
            onClick={() => {
              app.restoreSnapshot(before);
              dismiss();
            }}
          />
        ),
      },
      'record-undo',
    );
  };

  // 시트 주소(#/settings 등)일 때 뒤에 깔 목적지. 주소로 바로 들어오면 「이번 주」.
  const baseRef = useRef<Route>({ name: 'week' });
  if (!SHEET_ROUTES.has(route.name)) baseRef.current = route;
  // 비교 시트는 그 기술 상세 위에 뜬다(주소로 바로 들어와도)
  if (route.name === 'tech-compare' || route.name === 'tech-pick') baseRef.current = { name: 'tech-detail', id: route.id };
  const base = baseRef.current;

  // v1 데이터를 옮겼으면 한 번 알린다.
  const { migrated, clearMigrated } = app;
  useEffect(() => {
    if (migrated === null) return;
    if (migrated.sessions > 0 || migrated.cards > 0) {
      notify({ body: `기록 ${migrated.sessions}개, 카드 ${migrated.cards}장을 가져왔어요` });
    }
    clearMigrated();
  }, [migrated, clearMigrated, toast]);

  /** 오늘 큐와 하던 복습 ("내릴 때 끄면 그 자리부터"). 날짜가 바뀌었으면 오늘 큐로 새로 만든다. */
  const review = useMemo(() => reviewNow(state, today), [state, today]);
  const { queue, isResumable } = review;
  /** 지금 복습을 누르면 볼 장수 */
  const dueCount = review.next.length;

  // ── 리듬·쉬는 주·복귀(스펙 4). 저장하지 않고 볼 때마다 계산한다. 복습 쪽 판정은 `queueOptionsOf`가 같은 함수로 한다 ──
  const sessionDates = useMemo(() => state.sessions.map((s) => s.date), [state.sessions]);
  const isRest = isRestWeek(sessionDates, state.restWeeks, today);
  const isReturn = isReturnMode(sessionDates, state.restWeeks, today);
  const isLightWeek = isReturn || isReturnWeek(state.sessions, today);
  const rhythm = useMemo(() => rhythmOf(sessionDates, state.restWeeks, today), [sessionDates, state.restWeeks, today]);
  const rhythmText = rhythmLabel(rhythm, isReturn);

  // ── 「도장 가는 날」 카드(질문 알림 1단계, 서버 없이). 앱을 열 때·다시 그릴 때 그 시각으로 정한다 ──
  const openQuestionCount = openQuestions(state.questions).length;
  /** 이 화면에서 「닫기」를 누른 날. 저장소에 못 적어도 그날 이 화면에서는 닫힌다 */
  const [dojoDismissedOn, setDojoDismissedOn] = useState<string | null>(null);
  const dojoDayKind = dojoDayOf({
    today,
    hour: new Date().getHours(),
    trainingWeekdays: state.settings.trainingWeekdays,
    sessionDates,
    restWeeks: state.restWeeks,
  });
  const dojoDay = dojoDayKind === null || dojoDismissedOn === today || isDismissedOn(today) ? null : dojoDayKind;
  const dismissDojoDay = () => {
    dismissOn(today);
    setDojoDismissedOn(today);
  };
  // 「도장 가는 날」 잠금 화면 알림(public/push-sw.js)이 읽을 물을 것 수. 실패해도 앱은 그대로
  useEffect(() => {
    void mirrorOpenQuestionCount(openQuestionCount);
  }, [openQuestionCount]);

  // ── 「도장 가는 날」 잠금 화면 알림(질문 알림 2단계, lib/push.ts). 알림 서버 설정이 없는 빌드면 null ──
  const pushNotice = usePushNotice(state.settings.trainingWeekdays);
  // 알림을 눌렀는데 앱이 이미 열려 있었다: 서비스 워커가 메시지로 알린다 → 이번 주 화면, 물을 것 펼침
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if ((event.data as { type?: unknown } | null)?.type === OPEN_QUESTIONS_MESSAGE) navigate(OPEN_QUESTIONS_PATH);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);
  /** 알림으로 들어온 주소(`#/?open=questions`). 이번 주가 물을 것을 펼친 뒤 `#/`로 바꿔 쓴다 */
  const isOpenQuestionsRequest = route.name === 'week' && isOpenQuestionsHash(window.location.hash);

  // ── 첫 주 흐름(스펙 8-4). 기록 0개면 「처음이에요」 카드와 「첫 기록 남기기」, 첫 정리 전에는 계획 카드를 감춘다 ──
  const stage = firstWeekStage(state);

  // ── 대련 계획(6라운드) ──
  const activePlan = selectActivePlan(state.plans);
  const isPlanOff = isPlanOffWeek(state.planOffWeeks, today);
  const planCtx = useMemo(
    () => suggestContext(state.plans, state.planChecks, state.sessions, today),
    [state.plans, state.planChecks, state.sessions, today],
  );
  const verdict = activePlan !== undefined ? evaluatePlan(activePlan, state.planChecks, today) : null;
  const planSuggestion =
    activePlan !== undefined && verdict !== null && isSuggestionVisible(activePlan, verdict, state.planChecks)
      ? verdictCopy(activePlan, verdict)
      : null;

  const plan = useMemo(
    () =>
      planDock({
        today,
        trainingWeekdays: state.settings.trainingWeekdays,
        isRestWeek: isRest,
        restWeeks: state.restWeeks,
        sessionDates,
        todaySessionId: state.sessions.filter((s) => s.date === today).at(-1)?.id ?? null,
        checkedDates: state.checkins.map((c) => c.date),
        pendingSessions: pendingSessions.length,
        pendingToday: pendingSessions.filter((s) => s.date === today).length,
        ...(organizeQueue[0] !== undefined
          ? { organizeTarget: organizeTargetOf(organizeQueue[0], today), dockLabelWidth: dockLabelWidthFor(viewportWidth) }
          : {}),
        ...(state.settings.weekdaysSetOn !== undefined ? { weekdaysSetOn: state.settings.weekdaysSetOn } : {}),
        // 정리한 기록에 기술을 더했으면 더한 기술만 센다(스펙 8-5)
        pendingTechniques: pendingSessions.reduce((n, s) => {
          const work = organizeWork(s);
          return n + work.techniqueIds.length + work.unknownNotes;
        }, 0),
        dueCards: dueCount,
        planCard: review.planCard,
        ownCards: review.ownCount,
        resume: isResumable ? { flow: 'review', done: review.index, total: review.cards.length } : null,
        hasActivePlan: activePlan !== undefined,
        isPlanOffThisWeek: isPlanOff,
        isReturnMode: isReturn,
        isFirstUse: stage === 'first',
      }),
    [
      stage,
      isRest,
      isReturn,
      sessionDates,
      state.restWeeks,
      activePlan,
      isPlanOff,
      today,
      state.settings.trainingWeekdays,
      state.settings.weekdaysSetOn,
      state.sessions,
      organizeQueue,
      state.checkins,
      pendingSessions,
      isResumable,
      review,
      dueCount,
    ],
  );

  const { startReview } = app;
  const progress = state.reviewProgress;
  const enterReview = (options: { replace?: boolean } = {}) => {
    startReview();
    navigate(routeToPath({ name: 'review' }), options);
  };

  // #/review로 바로 들어왔는데 오늘 큐가 아직 없으면 만든다.
  useEffect(() => {
    if (route.name === 'review' && (progress === null || progress.date !== today)) startReview();
  }, [route.name, progress, today, startReview]);

  const runAction = (action: PrimaryAction) => {
    switch (action.kind) {
      case 'resume':
      case 'review':
        enterReview();
        return;
      case 'organize':
        setOrganized(null);
        navigate(routeToPath({ name: 'organize' }));
        return;
      case 'checkin':
        navigate(routeToPath({ name: 'checkin' }));
        return;
      case 'log':
        navigate(routeToPath(action.date === today ? { name: 'log' } : { name: 'log', date: action.date }));
        return;
      case 'edit':
        navigate(routeToPath({ name: 'log-edit', id: action.sessionId }));
        return;
      case 'plan':
        navigate(routeToPath({ name: 'plan' }));
        return;
    }
  };

  /** 제안을 받아들이면 계획 만들기 P2가 미리 채워진 채로 열린다(확정 1탭) */
  const acceptSuggestion = () => {
    if (activePlan === undefined || verdict === null) return;
    if (verdict.kind === 'pick') {
      navigate(routeToPath({ name: 'plan', moment: verdict.moment }));
      return;
    }
    if (verdict.kind === 'fill') {
      navigate(routeToPath({ name: 'plan', moment: activePlan.moment }));
      return;
    }
    const s = suggestFrom(activePlan, verdict, planCtx);
    if (s === null) return;
    navigate(routeToPath({ name: 'plan', moment: s.content.moment, from: s.origin }));
  };

  const openTechnique = (id: string) => navigate(routeToPath({ name: 'tech-detail', id }));
  /** 흐름 안에서 「영상과 설명 보기」. 복습 진행·정리 초안은 이미 저장돼 있어 뒤로 가면 같은 자리다 */
  const openTechniqueFromFlow = (id: string, from: { flow: 'review' | 'organize'; cardId?: string }) => {
    setDetailFrom(from);
    openTechnique(id);
  };
  // 상세를 열면 최근 본 기술에 쌓는다. 흐름 밖 다른 목적지로 가면 흐름에서 나온 표시를 지운다.
  const { viewTechnique } = app;
  useEffect(() => {
    if (route.name === 'tech-detail') viewTechnique(route.id);
  }, [route, viewTechnique]);
  useEffect(() => {
    if (detailFrom === null) return;
    if (route.name === 'tech-detail' || route.name === 'tech-compare' || route.name === 'tech-pick' || route.name === detailFrom.flow) return;
    setDetailFrom(null);
  }, [route.name, detailFrom]);

  // 기술 화면에 오면 상세의 가이드 덩어리를 미리 받아 둔다(지연 로딩이라도 열 때 기다리지 않게).
  useEffect(() => {
    if (isTechDestination(route)) preloadGuide();
  }, [route]);

  const { addQuestion, removeQuestion, answerQuestion, unanswerQuestion } = app;
  const toggleQuestion = (techniqueId: string, text: string, next: boolean) => {
    if (next) {
      addQuestion(techniqueId, text);
      notify({ body: '사범님께 물을 것에 담았어요. 「이번 주」에서 볼 수 있어요' });
    } else {
      removeQuestion(techniqueId, text);
    }
  };
  /**
   * 검색 결과 없음의 「사범님께 물을 것에 담기」(10차 써 보기 2). 기술 없이 앱이 쓴 질문 틀로 담고, 되돌리기 8초(`question-undo`)
   */
  const toggleUnknownQuestion = (text: string, next: boolean) => {
    if (!next) {
      removeQuestion(undefined, text);
      return;
    }
    addQuestion(undefined, text, 'template');
    const dismiss = notify(
      {
        body: '사범님께 물을 것에 담았어요. 「이번 주」에서 볼 수 있어요',
        endContent: (
          <Button
            label="되돌리기"
            variant="secondary"
            size="lg"
            onClick={() => {
              removeQuestion(undefined, text);
              dismiss();
            }}
          />
        ),
      },
      'question-undo',
    );
  };
  /**
   * 내 말로 질문 적기·고치기 시트(스펙 12). 홈과 기술 상세가 같이 쓴다. 열 때마다 새로 그린다(key).
   * 상세에서 담으면 「이번 주」에서 볼 수 있다고 덧붙인다(가이드 질문 담기와 같은 문장).
   */
  const [questionSheet, setQuestionSheet] = useState<{ key: number; isOpen: boolean; target: QuestionSheetTarget }>({
    key: 0,
    isOpen: false,
    target: { kind: 'new' },
  });
  const openQuestionSheet = (target: QuestionSheetTarget) =>
    setQuestionSheet((s) => ({ key: s.key + 1, isOpen: true, target }));
  const closeQuestionSheet = () => setQuestionSheet((s) => ({ ...s, isOpen: false }));
  /** 질문을 담거나 고칠 때마다 는다. 「이번 주」가 접힌 물을 것을 펼쳐 방금 적은 질문을 보인다 */
  const [questionReveal, setQuestionReveal] = useState(0);
  const questionSheetEl = (
    <QuestionSheet
      key={questionSheet.key}
      isOpen={questionSheet.isOpen}
      target={questionSheet.target}
      recentViews={state.recentViews ?? []}
      myTechniqueIds={recentTechniqueIds}
      onClose={closeQuestionSheet}
      onAdd={(text, techniqueId) => {
        const isAdded = app.addOwnQuestion(text, techniqueId);
        // 기술 상세에서 적었으면(기술이 정해진 시트) 「이번 주」에서 볼 수 있다고 덧붙인다. 홈에서 「어느 기술?」을 골랐어도 홈이라 짧게
        const isFromDetail = questionSheet.target.kind === 'new' && questionSheet.target.techniqueId !== undefined;
        closeQuestionSheet();
        setQuestionReveal((n) => n + 1);
        notify({
          body: !isAdded
            ? '이미 물을 것에 있어요'
            : !isFromDetail
              ? '물을 것에 담았어요'
              : '사범님께 물을 것에 담았어요. 「이번 주」에서 볼 수 있어요',
        });
      }}
      onSave={(id, text, techniqueId) => {
        app.editOwnQuestion(id, text, { techniqueId });
        closeQuestionSheet();
        setQuestionReveal((n) => n + 1);
        notify({ body: '고쳤어요' });
      }}
      onDelete={(id) => {
        const removed = app.deleteOwnQuestion(id);
        closeQuestionSheet();
        if (removed === null) return;
        const dismiss = notify(
          {
            body: '질문을 지웠어요',
            endContent: (
              <Button
                label="되돌리기"
                variant="secondary"
                size="lg"
                onClick={() => {
                  app.restoreQuestion(removed);
                  dismiss();
                }}
              />
            ),
          },
          'question-undo',
        );
      }}
    />
  );
  /**
   * 사범님 답 적기·고치기 시트(스펙 14 2장)와 홈 「들은 답」 시트(3장). 답 고치기는 들은 답 시트 위에 겹쳐 뜨고,
   * 닫으면 들은 답 시트가 그대로 있다. 답을 다 지워 들은 답이 없어지면 들은 답 시트도 닫힌다.
   */
  const [answerSheet, setAnswerSheet] = useState<{ key: number; isOpen: boolean; target: AnswerSheetTarget | null }>({
    key: 0,
    isOpen: false,
    target: null,
  });
  const openAnswerSheet = (target: AnswerSheetTarget) => setAnswerSheet((s) => ({ key: s.key + 1, isOpen: true, target }));
  const closeAnswerSheet = () => setAnswerSheet((s) => ({ ...s, isOpen: false }));
  const [isAnsweredOpen, setAnsweredOpen] = useState(false);
  /** 「뺀 질문 N개」 줄로 열었는가. 그러면 시트의 뺀 질문 묶음을 펼친 채로 연다(8차 써 보기 8) */
  const [isSkippedFocus, setSkippedFocus] = useState(false);
  const answered = answeredQuestions(state.questions);
  const skipped = skippedQuestions(state.questions);
  const hasAnsweredSheet = answered.length > 0 || skipped.length > 0;
  /**
   * 보일 것이 없어 시트가 닫히면 연 상태도 내린다(7차 써 보기 10). 전에는 마지막 답을 지우면 시트만 안 보이고 열린 상태가 남아,
   * 다음에 답을 저장하는 순간 「들은 답」 시트가 저절로 떴다(렌더 중 조정)
   */
  if (isAnsweredOpen && !hasAnsweredSheet) setAnsweredOpen(false);
  /** 들은 답 시트에서 기술 이름을 눌러 간 기술. 그 상세가 「들은 답」 카드로 스크롤하고 지운다(7차 써 보기 4) */
  const [answersFocus, setAnswersFocus] = useState<string | null>(null);
  /** 「답 없이 목록에서 빼기」: 예전 「답 들었어요」 그대로 */
  const skipAnswer = (id: string) => {
    answerQuestion(id);
    const dismiss = notify(
      {
        body: '목록에서 뺐어요',
        endContent: (
          <Button
            label="되돌리기"
            variant="secondary"
            size="lg"
            onClick={() => {
              unanswerQuestion(id);
              dismiss();
            }}
          />
        ),
      },
      'question-undo',
    );
  };
  const answerSheetEl =
    answerSheet.target === null ? null : (
      <AnswerSheet
        key={answerSheet.key}
        isOpen={answerSheet.isOpen}
        target={answerSheet.target}
        onClose={closeAnswerSheet}
        onAnswer={(id, answer) => {
          // 알림은 그 답 카드가 실제로 나오는 날로(8차 써 보기 3). 같은 계산을 미리 해 본다
          const preview = answerWithText(state, id, answer, today, () => 'answer-preview');
          app.answerWithText(id, answer);
          closeAnswerSheet();
          notify({ body: answerSavedToast(preview, 'answer-preview', today) });
        }}
        onSkip={(id) => {
          closeAnswerSheet();
          skipAnswer(id);
        }}
        onSave={(id, answer) => {
          app.editAnswer(id, answer);
          closeAnswerSheet();
          notify({ body: '고쳤어요. 복습 카드도 바뀌었어요' });
        }}
        onDelete={(id) => {
          const removed = app.deleteAnswer(id);
          closeAnswerSheet();
          if (removed === null) return;
          // 질문은 「사범님께 물을 것」으로 돌아간다(7차 써 보기 2). 되돌리기는 8초(`toastDuration`)
          const dismiss = notify(
            {
              body: '답을 지웠어요',
              endContent: (
                <Button
                  label="되돌리기"
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    app.restoreAnswer(id, removed);
                    dismiss();
                  }}
                />
              ),
            },
            'question-undo',
          );
        }}
      />
    );
  const answeredSheetEl = (
    <AnsweredSheet
      isOpen={isAnsweredOpen && hasAnsweredSheet}
      isSkippedOpen={isSkippedFocus}
      questions={answered}
      skipped={skipped}
      onEdit={(question) => openAnswerSheet({ kind: 'edit', question })}
      onReopen={(question) => {
        const isReopened = app.reopenSkipped(question.id);
        notify({ body: isReopened ? '물을 것에 담았어요' : '이미 물을 것에 있어요' });
      }}
      onOpenTechnique={(techniqueId) => {
        setAnswersFocus(techniqueId);
        setAnsweredOpen(false);
      }}
      onClose={() => setAnsweredOpen(false)}
    />
  );
  const backToTech = () => goBack(routeToPath({ name: 'tech' }));
  const closeOverlay = () => goBack(routeToPath(base));
  const exitFlow = () => goBack(routeToPath({ name: 'week' }));

  const renderFlow = () => {
    if (route.name === 'plan') {
      return (
        <Suspense fallback={<FlowFrame onExit={exitFlow}>{null}</FlowFrame>}>
          <PlanBuilder
            key={routeToPath(route)}
            moment={route.moment}
            from={route.from}
            today={today}
            state={state}
            onExit={exitFlow}
            onObserve={() => {
              app.startObservePlan();
              goBack(routeToPath({ name: 'week' }));
              notify({ body: '어디서 얼어붙는지 봐 둘게요. 기록할 때 하나만 물어볼게요' });
            }}
            onSave={(content, options) => {
              app.savePlan(content, options);
              goBack(routeToPath({ name: 'week' }));
              notify({ body: planSavedToast(queueOptionsOf(state, today), today) });
            }}
          />
        </Suspense>
      );
    }
    if (route.name === 'review') {
      return (
        <Review
          cards={review.cards}
          index={review.index}
          plans={state.plans}
          done={reviewDone(state, today)}
          onMore={() => startReview()}
          repeatOf={(cardId) => repeatInReview(state, cardId, today)}
          onGrade={(card, grade) => app.gradeCard(card.id, grade)}
          onSeenAgain={(card) => app.seeAgain(card.id)}
          onRehearsed={(card) => app.rehearseCard(card.id)}
          revealedCardId={detailFrom?.flow === 'review' ? detailFrom.cardId : undefined}
          onOpenTechnique={(id, cardId) => openTechniqueFromFlow(id, { flow: 'review', cardId })}
          answeredOn={(questionId) => state.questions.find((q) => q.id === questionId)?.answeredAt}
          onExit={exitFlow}
        />
      );
    }
    // 정리
    if (organized !== null) {
      const reflectPlan = organized.reflectPlan;
      if (organized.step === 'reflect' && reflectPlan !== undefined) {
        return (
          <PlanReflect
            key={organized.session.id}
            plan={reflectPlan}
            date={organized.session.date}
            status={`정리 ${organized.steps + 1} / ${organized.steps + 1} · 대련 돌아보기`}
            progress={{ value: organized.steps + 1, max: organized.steps + 1 }}
            onDone={(answer) => {
              if (answer !== null) {
                app.reflectPlan(
                  { planId: reflectPlan.id, sessionId: organized.session.id, date: organized.session.date },
                  answer,
                );
              }
              setSkipNotice(null);
              setOrganized({ ...organized, step: 'after' });
            }}
            onExit={exitFlow}
          />
        );
      }
      // 새 카드가 언제 나오는지. 큐와 같은 판정(`queueOptionsOf` → `nextReviewDate`)이고 복습 끝과 같은 날짜 말이다(복습 흐름 2)
      const firstReview = organizedCopy(
        firstReviewDate(state.cards, organized.memoTechniqueIds, queueOptionsOf(state, today)),
        today,
      );
      // 오늘 만든 카드(지운 기록의 카드는 빠진다). 미리 보기 끝 제목은 그 카드들이 처음 나오는 날
      const previewCards = (madeToday.date === today ? madeToday.ids : [])
        .map((id) => state.cards.find((c) => c.id === id))
        .filter((c): c is Card => c !== undefined && c.archivedAt === undefined);
      if (organized.isPreviewing === true) {
        return (
          <CardPreview
            cards={previewCards}
            endTitle={previewEndTitle(previewCards, queueOptionsOf(state, today))}
            onExit={exitFlow}
          />
        );
      }
      const todayLeft = organized.isLater ? 0 : pendingSessions.filter((s) => s.date === today).length;
      return (
        <Handoff
          made={organized.made}
          madeKinds={madeKindsLine(organized.madeCards)}
          firstReview={firstReview}
          due={dueCount}
          hasMoreToday={todayLeft > 0}
          olderCount={organized.isLater ? 0 : pendingSessions.length - todayLeft}
          previewCount={previewCards.length}
          onNext={() => {
            setSkipNotice(null);
            setOrganized(null);
          }}
          onPreview={() => {
            setSkipNotice(null);
            setOrganized({ ...organized, isPreviewing: true });
          }}
          onReview={() => enterReview({ replace: true })}
          onExit={exitFlow}
        />
      );
    }
    const laterId = route.name === 'organize' ? route.id : undefined;
    const pending = laterId !== undefined ? organizeTarget : organizeQueue[0];
    const isLater = laterId !== undefined;
    if (pending === undefined) {
      return (
        <FlowFrame
          onExit={exitFlow}
          actions={<Button label="이번 주로" variant="primary" size="lg" width="100%" onClick={exitFlow} />}
        >
          <EmptyState title="정리할 기록이 없어요" description="도장에 다녀와서 기록하면 여기서 정리해요" />
        </FlowFrame>
      );
    }
    /** 정리 끝에 물을 대련 돌아보기. 「건너뛴 기술 적기」로 들어왔으면 묻지 않는다 */
    const reflectPlan = isLater ? undefined : reflectPlanOf(pending, state.plans, state.planChecks);
    const finishOrganize = (entries: OrganizeEntry[]) => {
      const { made, madeCards } = app.organizeSession(pending.id, entries);
      setMadeToday((old) => ({
        date: today,
        ids: [...(old.date === today ? old.ids : []), ...madeCards.map((c) => c.id)],
      }));
      const memoTechniqueIds = entries.filter((e) => e.memo !== null).map((e) => e.techniqueId);
      setOrganized({
        session: pending,
        made,
        madeCards,
        memoTechniqueIds,
        step: reflectPlan === undefined ? 'after' : 'reflect',
        steps: entries.length,
        ...(reflectPlan === undefined ? {} : { reflectPlan }),
        isLater,
      });
    };
    /** 건너뛰기. `next`가 초안이면 다음 기술로, 답 목록이면 마지막이라 정리를 끝낸다. */
    const skip = (techniqueIds: string[], undo: OrganizeDraft, next: OrganizeDraft | OrganizeEntry[]) => {
      const isFinished = Array.isArray(next);
      const before = isFinished ? { cards: state.cards, notes: state.notes, sessions: state.sessions } : null;
      if (isFinished) finishOrganize(next);
      else app.saveOrganizeDraft(next);
      const name =
        techniqueIds.length === 1 ? (byId(techniqueIds[0] ?? '')?.ko ?? '') : `기술 ${techniqueIds.length}개`;
      setSkipNotice({
        text: `${withJosa(name, '는')} 카드로 다시 볼게요`,
        onUndo: () => {
          app.undoSkip(undo, before);
          setOrganized(null);
          setSkipNotice(null);
        },
      });
    };
    return (
      <Organize
        key={pending.id}
        session={pending}
        today={today}
        hasReflectStep={reflectPlan !== undefined}
        // 이 기록의 초안(다른 기록을 먼저 정리하느라 밀려나 있던 것 포함)
        draft={draftFor(state, pending.id)}
        onChangeDraft={app.saveOrganizeDraft}
        onNext={(draft) => {
          setSkipNotice(null);
          app.saveOrganizeDraft(draft);
        }}
        onSkip={skip}
        onMatchUnknown={(noteIndex, techniqueId) => app.matchUnknownNote(pending.id, noteIndex, techniqueId)}
        onDone={(entries) => {
          setSkipNotice(null);
          finishOrganize(entries);
        }}
        onOpenTechnique={(id) => openTechniqueFromFlow(id, { flow: 'organize' })}
        coachAnswers={answered}
        onExit={exitFlow}
      />
    );
  };

  const renderDestination = (r: Route) => {
    switch (r.name) {
      case 'tech':
        return (
          // 검색 결과를 눌러 옮기면 검색칸을 비운다(S씨 써 보기 1). 목록에서 누를 때는 이미 비어 있다
          <Tech
            query={query}
            recentViews={state.recentViews ?? []}
            reps={state.reps}
            notes={state.notes}
            onOpenTechnique={(id) => {
              setQuery('');
              openTechnique(id);
            }}
            onOpenBasics={() => {
              setQuery('');
              navigate(routeToPath({ name: 'basics' }));
            }}
            onOpenGlossary={() => navigate(routeToPath({ name: 'glossary' }))}
            onOpenTerm={(id) => {
              setQuery('');
              openTermNext(id);
              navigate(routeToPath({ name: 'glossary' }));
            }}
            isUnknownQueued={(text) => isQueued(state.questions, undefined, text)}
            onToggleUnknown={toggleUnknownQuestion}
          />
        );
      case 'tech-detail': {
        const tech = byId(r.id);
        if (tech === undefined) return null;
        return (
          <Detail
            key={tech.id}
            tech={tech}
            reps={state.reps[tech.id] ?? 0}
            notes={state.notes[tech.id] ?? []}
            autoplayVideo={state.settings.autoplayVideo}
            onOpenTechnique={openTechnique}
            onOpenGlossary={() => navigate(routeToPath({ name: 'glossary' }))}
            isCompareOpen={route.name === 'tech-compare' && route.id === tech.id}
            onOpenCompare={() => navigate(routeToPath({ name: 'tech-compare', id: tech.id }))}
            onCloseCompare={closeOverlay}
            compareWith={route.name === 'tech-compare' && route.id === tech.id ? route.with : undefined}
            isPickOpen={route.name === 'tech-pick' && route.id === tech.id}
            onOpenPick={() => navigate(routeToPath({ name: 'tech-pick', id: tech.id }))}
            onClosePick={closeOverlay}
            onPick={(id) => navigate(routeToPath({ name: 'tech-compare', id: tech.id, with: id }), { replace: true })}
            pickCandidates={pickCandidates({
              today,
              sessions: state.sessions,
              recentViews: state.recentViews ?? [],
              excludeId: tech.id,
              isTechnique: (id) => byId(id) !== undefined,
            })}
            onSwitchTechnique={(id) => navigate(routeToPath({ name: 'tech-detail', id }), { replace: true })}
            onEditMemo={(note, memo) => {
              app.editMemo({ techniqueId: tech.id, ...note }, memo);
              notify({ body: '고쳤어요. 복습 카드도 바뀌었어요' });
            }}
            isQueued={(techniqueId, text) => isQueued(state.questions, techniqueId, text)}
            onToggleQuestion={toggleQuestion}
            ownQuestions={openQuestions(state.questions).filter((q) => q.origin === 'mine' && q.techniqueId === tech.id)}
            onWriteQuestion={() => openQuestionSheet({ kind: 'new', techniqueId: tech.id })}
            onEditQuestion={(question) => openQuestionSheet({ kind: 'edit', question })}
            onAnswerQuestion={(question) => openAnswerSheet({ kind: 'answer', question })}
            answeredQuestions={answered.filter((q) => q.techniqueId === tech.id)}
            onEditAnswer={(question) => openAnswerSheet({ kind: 'edit', question })}
            isAnswersFocused={answersFocus === tech.id}
            onAnswersFocused={() => setAnswersFocus(null)}
          />
        );
      }
      case 'basics':
        return <Basics />;
      case 'glossary':
        return <Glossary />;
      default:
        return (
          <ThisWeek
            today={today}
            plan={plan}
            queue={queue}
            sessions={state.sessions}
            organizeNext={organizeQueue[0]}
            trainingWeekdays={state.settings.trainingWeekdays}
            saveFailed={app.saveFailed}
            onAction={runAction}
            onLogToday={() => runAction({ kind: 'log', date: today, label: '' })}
            onEditRecord={(id) => navigate(routeToPath({ name: 'log-edit', id }))}
            onOpenSettings={() => navigate(routeToPath({ name: 'settings' }))}
            onDownloadBackup={() => downloadBackup(state, today)}
            rhythmLabel={rhythmText}
            isLastWeekOpen={isLastWeekOpen(sessionDates, state.restWeeks, today)}
            isRestWeek={isRest}
            hideDeferred={isRest || isLightWeek}
            canOpenRhythm={canOpenRhythm(rhythm, isReturn, restCandidates(sessionDates, state.restWeeks, today))}
            onOpenRhythm={() => navigate(routeToPath({ name: 'rhythm' }))}
            dojoDay={dojoDay}
            onDismissDojoDay={dismissDojoDay}
            isOpenQuestionsRequest={isOpenQuestionsRequest}
            onOpenQuestionsHandled={() => navigate(routeToPath({ name: 'week' }), { replace: true })}
            planCard={
              stage === 'first' ? (
                <FirstTimeCard
                  onBrowse={() => {
                    openCoreViewNext();
                    navigate(routeToPath({ name: 'tech' }));
                  }}
                />
              ) : stage === 'logged' ? null : (
                <PlanCard
                  isReturn={isReturn}
                  onOpenBasics={() => navigate(routeToPath({ name: 'basics' }))}
                  onRestThisWeek={() => app.setRestWeek(startOfWeek(today), true)}
                  plan={activePlan}
                  isPlanOff={isPlanOff}
                  lastLine={activePlan !== undefined ? lastCheckLine(activePlan, state.planChecks) : null}
                  suggestion={planSuggestion}
                  askQuestion={
                    activePlan?.shape === 'ask'
                      ? openQuestions(state.questions).find((q) => activePlan.questionIds.includes(q.id))
                      : undefined
                  }
                  isDockPlan={plan.primary.kind === 'plan'}
                  onBuild={() => navigate(routeToPath({ name: 'plan' }))}
                  onChange={() => navigate(routeToPath({ name: 'plan-change' }))}
                  onAcceptSuggestion={acceptSuggestion}
                  onDismissSuggestion={() => activePlan !== undefined && app.dismissPlanSuggestion(activePlan.id)}
                />
              )
            }
            questions={newestFirst(openQuestions(state.questions))}
            onWriteQuestion={() => openQuestionSheet({ kind: 'new' })}
            questionRevealSignal={questionReveal}
            onEditQuestion={(question) => openQuestionSheet({ kind: 'edit', question })}
            onAnswerQuestion={(question) => openAnswerSheet({ kind: 'answer', question })}
            answeredCount={answered.length}
            skippedCount={skipped.length}
            onOpenAnswered={() => {
              setSkippedFocus(false);
              setAnsweredOpen(true);
            }}
            onOpenSkipped={() => {
              setSkippedFocus(true);
              setAnsweredOpen(true);
            }}
          />
        );
    }
  };

  const isFlow = FLOW_ROUTES.has(route.name);
  const shown = isFlow ? route : base;
  const shownId = shownDetailId(shown);
  /**
   * 다른 기술 상세에서 왔으면 뒤로 단추가 그 기술 이름(「‹ 업어치기」)이고 브라우저 뒤로와 같다(기술 찾아보기 2차 5).
   * 주소가 바뀔 때마다 다시 그려지므로 지금 칸의 `prev`를 그대로 읽는다.
   */
  const backTarget = shownId === null ? null : backTargetOf(previousPath(), shownId, isTechnique);
  const backTechnique = backTarget?.kind === 'technique' ? byId(backTarget.id) : undefined;
  // 화면이 바뀌면 본문을 맨 위로, 뒤로 가기면 보던 자리로(`lib/scroll-memory.ts`). 시트는 뒤 화면이 그대로라 열쇠가 같다
  useScreenScroll(routeToPath(shown));
  // 흐름에 들어간 시각. FlowFrame이 「들어옴(아래에서)」과 「다음 단계(오른쪽에서)」를 가르는 데 쓴다(디자인 라운드 6).
  if (isFlow && !wasFlow.current) flowEnteredAt.current = performance.now();
  wasFlow.current = isFlow;

  /** 한 줄 Dock (설계 3-3): 왼쪽은 그 목적지의 주 행동, 오른쪽은 반대편 목적지로 가는 버튼. */
  const dock = isTechDestination(shown) ? (
    <HStack gap={2} vAlign="center">
      <TextInput
        label="기술 검색"
        isLabelHidden
        placeholder="기술·용어 찾기"
        startIcon="search"
        size="lg"
        hasClear
        width="100%"
        value={query}
        onChange={(value) => {
          setQuery(value);
          if (shown.name !== 'tech') navigate(routeToPath({ name: 'tech' }));
        }}
      />
      <Button label="이번 주" variant="secondary" size="lg" onClick={() => navigate(routeToPath({ name: 'week' }))} />
    </HStack>
  ) : (
    <HStack gap={2} vAlign="center">
      <Button
        label={plan.primary.label}
        variant={plan.variant}
        size="lg"
        width="100%"
        onClick={() => runAction(plan.primary)}
      />
      <Button label="기술" variant="secondary" size="lg" onClick={() => navigate(routeToPath({ name: 'tech' }))} />
    </HStack>
  );

  const logDate = route.name === 'log' ? (route.date ?? today) : today;
  /** 빠른 기록 칩 앞자리(8차 써 보기 6): 열린 물을 것(새것 먼저) → 들은 답 → 최근 본 기술 */
  const logPriorityIds = [
    ...newestFirst(openQuestions(state.questions)).map((q) => q.techniqueId),
    ...answered.map((q) => q.techniqueId),
    ...(state.recentViews ?? []).slice(0, 3),
  ].filter((id): id is string => id !== undefined);
  /** 그날 계획 칩을 받을 계획. 새 기록은 시트를 연 뒤 만든 계획을 빼고(설계 8장), 고치기는 그날 계획 그대로 */
  const askedPlanOn = (date: string, openedAt?: string) => {
    const candidate = planForSession(date, state.plans, openedAt);
    return asksPlanAnswer(candidate) ? candidate : undefined;
  };
  const editingPlan = editing !== undefined ? askedPlanOn(editing.date) : undefined;
  const checkinDate = plan.primary.kind === 'checkin' ? plan.primary.date : null;

  const topNav = isFlow ? undefined : (
    <TopNav
      label="주 메뉴"
      heading={
        isTechSubpage(shown) ? (
          <Button
            label={detailFrom !== null ? (detailFrom.flow === 'review' ? '복습' : '정리') : (backTechnique?.ko ?? '기술')}
            variant="ghost"
            size="lg"
            icon={<Icon icon="chevronLeft" />}
            onClick={backTechnique !== undefined ? () => window.history.back() : backToTech}
          />
        ) : (
          <TopNavHeading heading={headingOf(shown)} />
        )
      }
      endContent={
        <IconButton
          label="설정"
          tooltip="설정"
          icon={<Icon icon={GearIcon} />}
          variant="ghost"
          size="lg"
          onClick={() => navigate(routeToPath({ name: 'settings' }))}
        />
      }
    />
  );

  return (
    <AppShell height="fill" contentPadding={0} mobileNav={false} variant="section" topNav={topNav}>
      {/* 흐름(정리·복습)은 FlowFrame이 위(「나중에」)와 아래(행동 버튼)를 직접 맡는다. */}
      {isFlow ? (
        <FlowEntryContext.Provider value={flowEnteredAt.current}>
          <FlowNoticeContext.Provider value={route.name === 'organize' ? skipNotice : null}>
            {renderFlow()}
          </FlowNoticeContext.Provider>
        </FlowEntryContext.Provider>
      ) : (
        <Layout
          height="fill"
          padding={3}
          content={
            <LayoutContent padding={4}>
              {/* 더 깊은 화면(상세·기본기·용어)만 오른쪽에서 들어온다. Dock으로 오가는 두 목적지와 뒤로 가기는 움직이지 않는다. */}
              <Reveal key={routeToPath(shown)} preset="push" isEnabled={isTechSubpage(shown)}>
                {renderDestination(shown)}
              </Reveal>
            </LayoutContent>
          }
          footer={
            <LayoutFooter label="주요 행동" hasDivider>
              {dock}
            </LayoutFooter>
          }
        />
      )}

      <QuickLog
        isOpen={route.name === 'log'}
        date={logDate}
        today={today}
        recentTechniqueIds={recentTechniqueIds}
        priorityTechniqueIds={logPriorityIds}
        // 복귀 첫 수련이면 쉬기 전 계획을 묻지 않는다(스펙 4). 첫 기록도 묻지 않는다: 대련 목표를 아직 본 적이 없다(스펙 8-4)
        planFor={(date) =>
          stage === 'first' || isFirstBack(sessionDates, date)
            ? undefined
            : askedPlanOn(date, logOpenedAt.current ?? undefined)
        }
        hasRecordOn={(date) => state.sessions.some((s) => s.date === date)}
        // 그날 마지막 기록의 고치기 시트로 바꾼다. 빠른 기록 자리를 바꾸므로 뒤로 가면 시트 앞 화면이다(스펙 8-5)
        onEditRecordOn={(date) => {
          const last = state.sessions.filter((s) => s.date === date).at(-1);
          if (last !== undefined) navigate(routeToPath({ name: 'log-edit', id: last.id }), { replace: true });
        }}
        onChangeDate={(date) =>
          navigate(routeToPath(date === today ? { name: 'log' } : { name: 'log', date }), { replace: true })
        }
        onClose={closeOverlay}
        saved={
          justSaved === null
            ? null
            : {
                session: justSaved.session,
                note: justSaved.note,
                minutes: estimateOrganizeMinutes(organizeCount(justSaved.session)),
                otherPending: pendingSessions.filter((s) => s.id !== justSaved.session.id).length,
              }
        }
        onOrganizeNow={() => {
          if (justSaved === null) return;
          setOrganizeLeadId(justSaved.session.id);
          setOrganized(null);
          setSkipNotice(null);
          navigate(routeToPath({ name: 'organize' }), { replace: true });
        }}
        onSave={(ids, notes, date, answer, logPlan, noSparring) => {
          const session = app.logSession(
            ids,
            notes,
            date,
            logPlan !== undefined && answer !== null ? { planId: logPlan.id, ...answer } : null,
            noSparring,
          );
          // 정리할 것이 있으면 시트가 저장 화면으로 바뀐다(8차 써 보기 1). 알림 대신 그 화면 맨 위 한 줄
          if (organizeCount(session) > 0) {
            const reach = savedReachLine(logPlan, answer);
            const back = isFirstBack(sessionDates, date) ? '복귀 첫 수련이에요' : null;
            setJustSaved({ session, note: back ?? reach });
            return;
          }
          closeOverlay();
          notify({
            body: isFirstBack(sessionDates, date)
              ? '저장했어요 · 복귀 첫 수련이에요'
              : savedToast(logPlan, answer, ids.length + notes.length > 0),
          });
        }}
      />

      {editing !== undefined ? (
        <QuickLog
          key={editing.id}
          isOpen={route.name === 'log-edit'}
          date={editing.date}
          today={today}
          recentTechniqueIds={recentTechniqueIds}
          record={editing}
          planFor={(date) => askedPlanOn(date)}
          initialAnswer={editingPlan !== undefined ? answerFor(state.planChecks, editingPlan.id, editing.id) : null}
          lossOf={(next) => lossOf(state, editing, next)}
          hasRecordOn={() => false}
          onChangeDate={() => undefined}
          onClose={closeOverlay}
          onSave={(ids, notes, date, answer, shownPlan, noSparring) => {
            const before = app.editSession(
              editing.id,
              // 그날 목표가 없는 날로 옮겼으면 대련 칩이 없으니 안 했다는 표시도 지운다
              { date, techniqueIds: ids, unknownNotes: notes, noSparring: shownPlan !== undefined && noSparring },
              {
                shownPlanId: shownPlan?.id,
                answer,
                isPlanSame: planForSession(editing.date, state.plans)?.id === planForSession(date, state.plans)?.id,
              },
            );
            closeOverlay();
            showUndo('기록을 고쳤어요', before);
          }}
          onDelete={() => {
            const before = app.deleteSession(editing.id);
            closeOverlay();
            showUndo('기록을 지웠어요', before);
          }}
          // 이 기록을 정리하며 적은 말. 기록 id가 없는 옛 메모는 어느 기록 것인지 몰라 여기 두지 않는다(상세 「내 메모」에서 고친다)
          memos={Object.entries(state.notes).flatMap(([techniqueId, list]) =>
            list.filter((n) => n.sessionId === editing.id).map((n) => ({ techniqueId, ...n })),
          )}
          onEditMemo={(ref, memo) => {
            app.editMemo(ref, memo);
            notify({ body: '고쳤어요. 복습 카드도 바뀌었어요' });
          }}
          onWriteSkipped={() => {
            setOrganized(null);
            navigate(routeToPath({ name: 'organize', id: editing.id }), { replace: true });
          }}
        />
      ) : null}

      {questionSheetEl}
      {answeredSheetEl}
      {answerSheetEl}

      <CheckinSheet
        isOpen={route.name === 'checkin'}
        date={checkinDate}
        question={plan.primary.label}
        onClose={closeOverlay}
        onWent={(date) => {
          app.answerCheckin(date, 'went');
          navigate(routeToPath({ name: 'log', date }), { replace: true });
        }}
        onMissed={(date) => {
          app.answerCheckin(date, 'missed');
          closeOverlay();
        }}
      />

      <PlanChangeSheet
        isOpen={route.name === 'plan-change'}
        plan={activePlan}
        nextDescription={completeSentence(
          activePlan !== undefined ? nextSuggestion(activePlan, planCtx)?.content : undefined,
        )}
        easierDescription={completeSentence(
          activePlan !== undefined ? easierSuggestion(activePlan, null, planCtx)?.content : undefined,
        )}
        onClose={closeOverlay}
        onNext={() =>
          navigate(
            routeToPath({ name: 'plan', moment: nextSuggestion(activePlan!, planCtx)?.content.moment, from: 'next' }),
            { replace: true },
          )
        }
        onEasier={() =>
          navigate(
            routeToPath({
              name: 'plan',
              moment: easierSuggestion(activePlan!, null, planCtx)?.content.moment ?? activePlan?.moment,
              from: 'easier',
            }),
            {
              replace: true,
            },
          )
        }
        onRedo={() => navigate(routeToPath({ name: 'plan', from: 'redo' }), { replace: true })}
        onEditSentence={(sentence) => {
          if (activePlan !== undefined) app.editPlanSentence(activePlan.id, sentence);
          closeOverlay();
          notify({ body: '문장을 고쳤어요' });
        }}
        onPlanOff={() => {
          app.setPlanOffThisWeek();
          closeOverlay();
          notify({ body: '이번 주는 목표 없이 가요. 다음 주에 다시 물어볼게요' });
        }}
      />

      <RhythmSheet
        isOpen={route.name === 'rhythm'}
        today={today}
        rhythm={rhythm}
        title={rhythmText ?? '쉬는 주 정하기'}
        isReturn={isReturn}
        candidates={restCandidates(sessionDates, state.restWeeks, today)}
        restWeeks={state.restWeeks}
        onToggle={app.setRestWeek}
        onClose={closeOverlay}
      />

      <SettingsSheet
        isRestWeek={isRest}
        onOpenRestWeeks={() => navigate(routeToPath({ name: 'rhythm' }), { replace: true })}
        isOpen={route.name === 'settings'}
        onClose={closeOverlay}
        trainingWeekdays={state.settings.trainingWeekdays}
        onChangeWeekdays={app.setTrainingWeekdays}
        autoplayVideo={state.settings.autoplayVideo}
        onChangeAutoplayVideo={app.setAutoplayVideo}
        onDownloadBackup={() => downloadBackup(state, today)}
        onImport={app.replaceState}
        onReset={app.resetAll}
        loopClosedSessions={
          isDebugAddress(window.location.search, window.location.hash)
            ? loopClosedCount(state.sessions, state.plans, state.planChecks)
            : null
        }
        notify={(options) => notify(options)}
        pushNotice={pushNotice}
      />
    </AppShell>
  );
}

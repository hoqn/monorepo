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

import type { OrganizeDraft, OrganizeEntry, Session } from './types';
import { useAppState } from './lib/use-app-state';
import { daysUntilFirstReview, organizedCopy } from './lib/organize';
import { lossOf, type RecordSnapshot } from './lib/records';
import {
  dueAfterPlanChange,
  ownCardsBackInDays,
  planSavedToast,
  queueOptionsOf,
  reviewDoneCopy,
  reviewNow,
} from './lib/review-state';
import { startOfWeek, todayISO } from './lib/date';
import {
  isFirstBack,
  isLastWeekOpen,
  isRestWeek,
  isReturnMode,
  isReturnWeek,
  restCandidates,
  rhythmLabel,
  rhythmOf,
} from './lib/rhythm';
import { downloadBackup } from './lib/backup';
import { withJosa } from './lib/josa';
import { planDock, type PrimaryAction } from './lib/primary-action';
import { FLOW_ROUTES, SHEET_ROUTES, goBack, navigate, routeToPath, useHashRoute, type Route } from './lib/router';
import { closesOnRouteChange, showsNoticeGoingTo, type ToastKind } from './lib/toast-rule';
import { byId } from './data/techniques';
import { isQueued, openQuestions } from './lib/questions';
import { GearIcon } from './components/GearIcon';
import { FlowEntryContext, Reveal } from './components/Motion';
import { useScreenScroll } from './components/ScrollMemory';
import { matbakTheme } from './theme';
import { ASTRYX_KO } from './data/astryx-ko';
import ThisWeek from './screens/ThisWeek';
import Tech from './screens/Tech';
import Detail, { preloadGuide } from './screens/Detail';
import Basics from './screens/Basics';
import Glossary from './screens/Glossary';
import Review from './screens/Review';
import Organize from './screens/Organize';
import Handoff from './screens/Handoff';
import QuickLog from './screens/QuickLog';
import CheckinSheet from './screens/CheckinSheet';
import RhythmSheet from './screens/RhythmSheet';
import SettingsSheet from './screens/SettingsSheet';
import FlowFrame, { FlowNoticeContext, type FlowNotice } from './screens/FlowFrame';
import PlanCard from './screens/PlanCard';
import PlanChangeSheet from './screens/PlanChangeSheet';
import PlanReflect from './screens/PlanReflect';
import type { NextPlanResult } from './screens/NextPlan';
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
  savedToast,
  selectActivePlan,
  suggestContext,
  suggestFrom,
  verdictCopy,
} from './lib/plan';
import type { PlanContent } from './types';

// 계획 만들기는 가이드 원본(신호·힘 줄 곳·질문)을 쓰므로 그 덩어리와 함께 지연 로딩한다(첫 화면 번들 밖).
const PlanBuilder = lazy(() => import('./screens/PlanBuilder'));
// 회고 R4 「다음 계획」도 같은 덩어리(가이드 신호로 「같은 기술의 다른 신호」 후보를 만든다)
const NextPlan = lazy(() => import('./screens/NextPlan'));

/** 빈 칸 없이 조립되는 후보면 그 문장, 아니면 null(시트에는 순간 이름이 대신 보인다) */
function completeSentence(content: PlanContent | undefined): string | null {
  if (content === undefined) return null;
  const sentence = assembleSentence(content);
  return sentence.includes(BLANK) ? null : sentence;
}

const isTechnique = (id: string) => byId(id) !== undefined;

/** 토스트는 Dock 위에 하나만(스펙 2). 새 토스트가 뜨면 앞의 것을 바꾼다 */
const TOAST_LAYER = { maxVisible: 1, inset: { bottom: 64 } } as const;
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
   * 정리 흐름에서 방금 끝낸 기록. 기술 정리 → (그 수련에 계획이 있으면) RP 계획 돌아보기 →
   * (남은 기록이 없고 활성 계획이 있으면) R4 다음 계획, 아니면 정리 끝(Handoff).
   */
  const [organized, setOrganized] = useState<{
    session: Session;
    made: number;
    /** 메모를 쓴 기술(건너뛴 것은 빼고) */
    memoTechniqueIds: string[];
    step: 'reflect' | 'after';
    /** 「건너뛴 기술 적기」(#/organize/:id)로 들어왔는가. 끝나면 계획 돌아보기·다음 계획 없이 정리 끝으로(스펙 2) */
    isLater?: boolean;
  } | null>(null);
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
    const shown = toast({
      ...options,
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
        autoHideDuration: 8000,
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
  if (route.name === 'tech-compare') baseRef.current = { name: 'tech-detail', id: route.id };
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
        pendingTechniques: pendingSessions.reduce((n, s) => n + s.techniqueIds.length + s.unknownNotes.length, 0),
        dueCards: dueCount,
        planCard: review.planCard,
        ownCards: review.ownCount,
        resume: isResumable ? { flow: 'review', done: review.index, total: review.cards.length } : null,
        hasActivePlan: activePlan !== undefined,
        isPlanOffThisWeek: isPlanOff,
        isReturnMode: isReturn,
      }),
    [
      isRest,
      isReturn,
      sessionDates,
      state.restWeeks,
      activePlan,
      isPlanOff,
      today,
      state.settings.trainingWeekdays,
      state.sessions,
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

  /** R4 확정. 바로 확정할 수 있는 후보는 여기서 저장하고(1탭), 칸을 채워야 하면 계획 만들기로 간다 */
  const confirmNextPlan = (result: NextPlanResult, thenReview: boolean) => {
    if (result.kind === 'build') {
      navigate(routeToPath({ name: 'plan', moment: result.route.moment, from: result.route.from }), { replace: true });
      return;
    }
    if (result.kind === 'commit') {
      app.savePlan(result.content, { origin: result.origin, questions: result.questions });
      if (showsNoticeGoingTo(thenReview ? 'review' : 'week')) {
        notify({ body: planSavedToast(queueOptionsOf(state, today), today) });
      }
    } else if (result.dismiss && activePlan !== undefined) {
      app.dismissPlanSuggestion(activePlan.id);
    }
    if (thenReview) enterReview({ replace: true });
    else exitFlow();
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
    if (route.name === 'tech-detail' || route.name === 'tech-compare' || route.name === detailFrom.flow) return;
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
              notify({ body: '어디서 하얘지는지 봐 둘게요. 대련 끝나고 하나만 물을게요' });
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
          doneDescription={reviewDoneCopy(ownCardsBackInDays(state, today))}
          onGrade={(card, grade) => app.gradeCard(card.id, grade)}
          onRehearsed={(card) => app.rehearseCard(card.id)}
          revealedCardId={detailFrom?.flow === 'review' ? detailFrom.cardId : undefined}
          onOpenTechnique={(id, cardId) => openTechniqueFromFlow(id, { flow: 'review', cardId })}
          onExit={exitFlow}
        />
      );
    }
    // 정리
    if (organized !== null) {
      const sessionPlan = planForSession(organized.session.date, state.plans);
      // 복귀 첫 기록은 계획 돌아보기를 건너뛴다(쉬기 전 계획을 묻지 않았다, 스펙 4)
      if (organized.step === 'reflect' && organized.session.isReturn !== true && asksPlanAnswer(sessionPlan)) {
        return (
          <PlanReflect
            key={organized.session.id}
            plan={sessionPlan}
            date={organized.session.date}
            initial={answerFor(state.planChecks, sessionPlan.id, organized.session.id)}
            onDone={(answer) => {
              app.reflectPlan(
                { planId: sessionPlan.id, sessionId: organized.session.id, date: organized.session.date },
                answer,
              );
              setSkipNotice(null);
              setOrganized({ ...organized, step: 'after' });
            }}
            onExit={exitFlow}
          />
        );
      }
      // 새 카드가 언제 나오는지. 큐와 같은 판정(`queueOptionsOf` → `nextReviewDate`)이다(스펙 6-4)
      const organizedText = organizedCopy(
        organized.made,
        daysUntilFirstReview(state.cards, organized.memoTechniqueIds, queueOptionsOf(state, today)),
      );
      if (!organized.isLater && pendingSessions.length === 0 && asksPlanAnswer(activePlan) && !isPlanOff) {
        return (
          <Suspense fallback={<FlowFrame onExit={exitFlow}>{null}</FlowFrame>}>
            <NextPlan
              key={organized.session.id}
              plan={activePlan}
              state={state}
              today={today}
              doneLine={organizedText.status}
              due={dueCount}
              dueAfterChange={dueAfterPlanChange(state, today)}
              onConfirm={(result, thenReview) => confirmNextPlan(result, thenReview)}
              onExit={exitFlow}
            />
          </Suspense>
        );
      }
      return (
        <Handoff
          made={organized.made}
          firstReview={organizedText.when}
          due={dueCount}
          hasMore={!organized.isLater && pendingSessions.length > 0}
          onNext={() => {
            setSkipNotice(null);
            setOrganized(null);
          }}
          onReview={() => enterReview({ replace: true })}
          onExit={exitFlow}
        />
      );
    }
    const laterId = route.name === 'organize' ? route.id : undefined;
    const pending = laterId !== undefined ? organizeTarget : pendingSessions[0];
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
    const finishOrganize = (entries: OrganizeEntry[]) => {
      const made = app.organizeSession(pending.id, entries);
      const memoTechniqueIds = entries.filter((e) => e.memo !== null).map((e) => e.techniqueId);
      setOrganized({ session: pending, made, memoTechniqueIds, step: isLater ? 'after' : 'reflect', isLater });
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
        draft={state.organizeDraft}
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
        onExit={exitFlow}
      />
    );
  };

  const renderDestination = (r: Route) => {
    switch (r.name) {
      case 'tech':
        return (
          <Tech
            query={query}
            recentViews={state.recentViews ?? []}
            reps={state.reps}
            notes={state.notes}
            onOpenTechnique={openTechnique}
            onOpenBasics={() => navigate(routeToPath({ name: 'basics' }))}
            onOpenGlossary={() => navigate(routeToPath({ name: 'glossary' }))}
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
            onSwitchTechnique={(id) => navigate(routeToPath({ name: 'tech-detail', id }), { replace: true })}
            isQueued={(techniqueId, text) => isQueued(state.questions, techniqueId, text)}
            onToggleQuestion={toggleQuestion}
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
            onOpenRhythm={() => navigate(routeToPath({ name: 'rhythm' }))}
            planCard={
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
            }
            questions={openQuestions(state.questions)}
            onAnswerQuestion={(id) => {
              answerQuestion(id);
              notify(
                {
                  body: '목록에서 뺐어요',
                  endContent: (
                    <Button label="되돌리기" variant="secondary" size="lg" onClick={() => unanswerQuestion(id)} />
                  ),
                },
                'question-undo',
              );
            }}
          />
        );
    }
  };

  const isFlow = FLOW_ROUTES.has(route.name);
  const shown = isFlow ? route : base;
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
        placeholder="기술 이름으로 찾기"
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
            label={detailFrom === null ? '기술' : detailFrom.flow === 'review' ? '복습' : '정리'}
            variant="ghost"
            size="lg"
            icon={<Icon icon="chevronLeft" />}
            onClick={backToTech}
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
        // 복귀 첫 수련이면 쉬기 전 계획을 묻지 않는다(스펙 4)
        planFor={(date) => (isFirstBack(sessionDates, date) ? undefined : askedPlanOn(date, logOpenedAt.current ?? undefined))}
        hasRecordOn={(date) => state.sessions.some((s) => s.date === date)}
        onChangeDate={(date) =>
          navigate(routeToPath(date === today ? { name: 'log' } : { name: 'log', date }), { replace: true })
        }
        onClose={closeOverlay}
        onSave={(ids, notes, date, answer, logPlan) => {
          app.logSession(ids, notes, date, logPlan !== undefined && answer !== null ? { planId: logPlan.id, ...answer } : null);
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
          onSave={(ids, notes, date, answer, shownPlan) => {
            const before = app.editSession(
              editing.id,
              { date, techniqueIds: ids, unknownNotes: notes },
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
          onWriteSkipped={() => {
            setOrganized(null);
            navigate(routeToPath({ name: 'organize', id: editing.id }), { replace: true });
          }}
        />
      ) : null}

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
          notify({ body: '이번 주는 계획 없이 가요. 다음 주에 다시 물어볼게요' });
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
        loopClosedSessions={loopClosedCount(state.sessions, state.plans, state.planChecks)}
        notify={(options) => notify(options)}
      />
    </AppShell>
  );
}

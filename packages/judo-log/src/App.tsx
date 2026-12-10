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
import { useToast } from '@astryxdesign/core/Toast';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';

import type { Card, OrganizeDraft, OrganizeEntry, Session } from './types';
import { useAppState } from './lib/use-app-state';
import { daysUntilFirstReview } from './lib/organize';
import { buildQueue, type QueueOptions } from './lib/scheduler';
import { todayISO } from './lib/date';
import { downloadBackup } from './lib/backup';
import { withJosa } from './lib/josa';
import { planDock, type PrimaryAction } from './lib/primary-action';
import { FLOW_ROUTES, SHEET_ROUTES, goBack, navigate, routeToPath, useHashRoute, type Route } from './lib/router';
import { byId } from './data/techniques';
import { isQueued, openQuestions } from './lib/questions';
import { GearIcon } from './components/GearIcon';
import { FlowEntryContext, Reveal } from './components/Motion';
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
        <LayerProvider>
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
   * 정리 흐름에서 방금 끝낸 기록. 기술 정리 → (그 수련에 계획이 있으면) RP 계획 돌아보기 →
   * (남은 기록이 없고 활성 계획이 있으면) R4 다음 계획, 아니면 정리 끝(Handoff).
   */
  const [organized, setOrganized] = useState<{
    session: Session;
    made: number;
    /** 메모를 쓴 기술(건너뛴 것은 빼고) */
    memoTechniqueIds: string[];
    step: 'reflect' | 'after';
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

  // 시트 주소(#/settings 등)일 때 뒤에 깔 목적지. 주소로 바로 들어오면 「이번 주」.
  const baseRef = useRef<Route>({ name: 'week' });
  if (!SHEET_ROUTES.has(route.name)) baseRef.current = route;
  const base = baseRef.current;

  // v1 데이터를 옮겼으면 한 번 알린다.
  const { migrated, clearMigrated } = app;
  useEffect(() => {
    if (migrated === null) return;
    if (migrated.sessions > 0 || migrated.cards > 0) {
      toast({ body: `기록 ${migrated.sessions}개, 카드 ${migrated.cards}장을 가져왔어요` });
    }
    clearMigrated();
  }, [migrated, clearMigrated, toast]);

  const queueOptions: QueueOptions = useMemo(
    () => ({
      today,
      trainingWeekdays: state.settings.trainingWeekdays,
      recentTechniqueIds,
      reviewLog: state.reviewLog,
    }),
    [state.settings.trainingWeekdays, state.reviewLog, recentTechniqueIds, today],
  );
  const queue = useMemo(() => buildQueue(state.cards, queueOptions), [state.cards, queueOptions]);

  /**
   * 복습 중이던 큐가 남아 있으면 그 순서를 그대로 이어간다 ("내릴 때 끄면 그 자리부터").
   * 날짜가 바뀌었으면 오늘 큐로 새로 만든다.
   */
  const progress = state.reviewProgress;
  const isResumable = progress !== null && progress.date === today && progress.index < progress.queue.length;
  const reviewCards: Card[] = useMemo(() => {
    if (progress === null || progress.date !== today) return queue.cards;
    const byCardId = new Map(state.cards.map((c) => [c.id, c]));
    return progress.queue.map((id) => byCardId.get(id)).filter((c): c is Card => c !== undefined);
  }, [progress, today, queue.cards, state.cards]);
  const reviewIndex = progress !== null && progress.date === today ? progress.index : 0;
  /** 지금 복습을 누르면 볼 장수. 하던 복습이 있으면 그 큐가 이어지므로 남은 것만 센다. */
  const dueCount = isResumable ? reviewCards.length - reviewIndex : queue.cards.length;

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
        isRestWeek: false,
        sessionDates: state.sessions.map((s) => s.date),
        checkedDates: state.checkins.map((c) => c.date),
        pendingSessions: pendingSessions.length,
        pendingTechniques: pendingSessions.reduce((n, s) => n + s.techniqueIds.length + s.unknownNotes.length, 0),
        dueCards: dueCount,
        resume: isResumable ? { flow: 'review', done: reviewIndex, total: reviewCards.length } : null,
        hasActivePlan: activePlan !== undefined,
        isPlanOffThisWeek: isPlanOff,
        isReturnMode: false,
      }),
    [
      activePlan,
      isPlanOff,
      today,
      state.settings.trainingWeekdays,
      state.sessions,
      state.checkins,
      pendingSessions,
      isResumable,
      reviewCards.length,
      reviewIndex,
      dueCount,
    ],
  );

  const { startReview } = app;
  const enterReview = (options: { replace?: boolean } = {}) => {
    startReview(queue.cards.map((c) => c.id));
    navigate(routeToPath({ name: 'review' }), options);
  };

  // #/review로 바로 들어왔는데 오늘 큐가 아직 없으면 만든다.
  useEffect(() => {
    if (route.name === 'review' && (progress === null || progress.date !== today)) {
      startReview(queue.cards.map((c) => c.id));
    }
  }, [route.name, progress, today, queue.cards, startReview]);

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
      toast({ body: '계획을 정했어요 · 수련 전날 다시 보여 드릴게요' });
    } else if (result.dismiss && activePlan !== undefined) {
      app.dismissPlanSuggestion(activePlan.id);
    }
    if (thenReview) enterReview({ replace: true });
    else exitFlow();
  };

  const openTechnique = (id: string) => navigate(routeToPath({ name: 'tech-detail', id }));

  // 기술 화면에 오면 상세의 가이드 덩어리를 미리 받아 둔다(지연 로딩이라도 열 때 기다리지 않게).
  useEffect(() => {
    if (isTechDestination(route)) preloadGuide();
  }, [route]);

  const { addQuestion, removeQuestion, answerQuestion, unanswerQuestion } = app;
  const toggleQuestion = (techniqueId: string, text: string, next: boolean) => {
    if (next) {
      addQuestion(techniqueId, text);
      toast({ body: '사범님께 물을 것에 담았어요. 「이번 주」에서 볼 수 있어요' });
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
              toast({ body: '어디서 하얘지는지 봐 둘게요. 대련 끝나고 하나만 물을게요' });
            }}
            onSave={(content, options) => {
              app.savePlan(content, options);
              goBack(routeToPath({ name: 'week' }));
              toast({ body: '계획을 정했어요 · 수련 전날 다시 보여 드릴게요' });
            }}
          />
        </Suspense>
      );
    }
    if (route.name === 'review') {
      return (
        <Review
          cards={reviewCards}
          index={reviewIndex}
          onGrade={(card, grade) => app.gradeCard(card.id, grade)}
          onExit={exitFlow}
        />
      );
    }
    // 정리
    if (organized !== null) {
      const sessionPlan = planForSession(organized.session.date, state.plans);
      if (organized.step === 'reflect' && asksPlanAnswer(sessionPlan)) {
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
      if (pendingSessions.length === 0 && asksPlanAnswer(activePlan) && !isPlanOff) {
        return (
          <Suspense fallback={<FlowFrame onExit={exitFlow}>{null}</FlowFrame>}>
            <NextPlan
              key={organized.session.id}
              plan={activePlan}
              state={state}
              today={today}
              made={organized.made}
              due={dueCount}
              onConfirm={(result, thenReview) => confirmNextPlan(result, thenReview)}
              onExit={exitFlow}
            />
          </Suspense>
        );
      }
      return (
        <Handoff
          made={organized.made}
          firstReviewDays={daysUntilFirstReview(state.cards, organized.memoTechniqueIds, queueOptions)}
          due={dueCount}
          hasMore={pendingSessions.length > 0}
          onNext={() => {
            setSkipNotice(null);
            setOrganized(null);
          }}
          onReview={() => enterReview({ replace: true })}
          onExit={exitFlow}
        />
      );
    }
    const pending = pendingSessions[0];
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
      setOrganized({ session: pending, made, memoTechniqueIds, step: 'reflect' });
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
            onOpenSettings={() => navigate(routeToPath({ name: 'settings' }))}
            onDownloadBackup={() => downloadBackup(state, today)}
            planCard={
              <PlanCard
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
              toast({
                body: '목록에서 뺐어요',
                endContent: (
                  <Button label="되돌리기" variant="secondary" size="lg" onClick={() => unanswerQuestion(id)} />
                ),
              });
            }}
          />
        );
    }
  };

  const isFlow = FLOW_ROUTES.has(route.name);
  const shown = isFlow ? route : base;
  // 흐름에 들어간 시각. FlowFrame이 「들어옴(아래에서)」과 「다음 단계(오른쪽에서)」를 가르는 데 쓴다(디자인 라운드 6).
  if (isFlow && !wasFlow.current) flowEnteredAt.current = performance.now();
  wasFlow.current = isFlow;

  /** 한 줄 Dock (설계 3-3): 왼쪽은 그 목적지의 주 행동, 오른쪽은 반대편 목적지로 가는 버튼. */
  const dock = isTechDestination(shown) ? (
    <HStack gap={2} vAlign="center">
      <TextInput
        label="기술 검색"
        isLabelHidden
        placeholder="안다리 · 오우치 · ouchi"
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
  const logCandidate = planForSession(logDate, state.plans, logOpenedAt.current ?? undefined);
  const logPlan = asksPlanAnswer(logCandidate) ? logCandidate : undefined;
  const checkinDate = plan.primary.kind === 'checkin' ? plan.primary.date : null;

  const topNav = isFlow ? undefined : (
    <TopNav
      label="주 메뉴"
      heading={
        isTechSubpage(shown) ? (
          <Button label="기술" variant="ghost" size="lg" icon={<Icon icon="chevronLeft" />} onClick={backToTech} />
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
        plan={logPlan}
        onClose={closeOverlay}
        onSave={(ids, notes, date, answer) => {
          app.logSession(ids, notes, date, logPlan !== undefined && answer !== null ? { planId: logPlan.id, ...answer } : null);
          closeOverlay();
          toast({ body: savedToast(logPlan, answer) });
        }}
      />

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
          toast({ body: '문장을 고쳤어요' });
        }}
        onPlanOff={() => {
          app.setPlanOffThisWeek();
          closeOverlay();
          toast({ body: '이번 주는 계획 없이 가요. 다음 주에 다시 물어볼게요' });
        }}
      />

      <SettingsSheet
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
      />
    </AppShell>
  );
}

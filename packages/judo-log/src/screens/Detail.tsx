import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Banner } from '@astryxdesign/core/Banner';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Token } from '@astryxdesign/core/Token';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { Divider } from '@astryxdesign/core/Divider';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import type { InstructorQuestion, Technique, TechniqueNote } from '../types';
import { CATEGORY_LABEL, groupOf } from '../data/techniques';
import { GUIDE_SAFETY_LEVEL } from '../data/guide-index';
import { confusableOf, orderedFor } from '../data/confusables';
import { byId } from '../data/techniques';
import { josa } from '../lib/josa';
import { formatKoreanDate, formatMonthDay } from '../lib/date';
import { ANSWER_TEXT } from './AnsweredSheet';
import { createTermMarker, glanceFromTechnique, hideHanjaInParens, termsIn, type TermHit } from '../lib/glance';
import TermText, { TermSegments } from '../components/TermText';
import { headerSubLine, otherNamesLine, recordCountLabel } from '../lib/name-display';
import VideoPlayer from '../components/VideoPlayer';
import TechniqueMark from './TechniqueMark';
import GlanceCard from './GlanceCard';
import TermSheet from './TermSheet';
import MemoEditSheet from './MemoEditSheet';
import { Button } from '@astryxdesign/core/Button';
import type { AskProps } from './Guide';
import { APP_TOKENS } from '../design-tokens';
import StepList from '../components/StepList';
import { MINE_TAG } from '../components/tag-styles';
import { followMainToElement } from '../components/ScrollMemory';
import ComparePickSheet from './ComparePickSheet';
import { pairAsk, type PickCandidates } from '../lib/compare-pick';
import { marksFor } from '../lib/youtube';
import type { ConfusableGroup } from '../data/confusables';

// 가이드 본문(원본 JSON 포함)은 가이드가 있는 기술을 열 때만 불러온다. 첫 화면 번들에서 뺀다.
const loadGuide = () => import('./Guide');
const GuideSafetyTop = lazy(() => loadGuide().then((m) => ({ default: m.GuideSafetyTop })));
const GuideSummary = lazy(() => loadGuide().then((m) => ({ default: m.GuideSummary })));
const GuideBody = lazy(() => loadGuide().then((m) => ({ default: m.GuideBody })));
const GuideGlance = lazy(() => loadGuide().then((m) => ({ default: m.GuideGlance })));
// 비교 시트 본문은 가이드 원문을 쓴다. 시트를 열 때 불러온다
const CompareSheet = lazy(() => import('./CompareSheet'));

/** 기술 목록이 떠 있을 때 미리 불러 두면 상세를 열 때 기다리지 않는다. */
export function preloadGuide(): void {
  void loadGuide();
}

interface DetailProps extends AskProps {
  tech: Technique;
  reps: number;
  notes: TechniqueNote[];
  autoplayVideo: boolean;
  onOpenTechnique: (id: string) => void;
  onOpenGlossary: () => void;
  /** 헷갈리는 기술 시트(#/tech/:id/vs)가 떠 있는지 */
  isCompareOpen: boolean;
  onOpenCompare: () => void;
  onCloseCompare: () => void;
  /** 「다른 기술과 비교」로 고른 짝(#/tech/:id/vs/:with). 없으면 헷갈리는 기술 묶음 */
  compareWith?: string;
  /** 「다른 기술과 비교」 고르기 시트(#/tech/:id/pick)가 떠 있는지(10차 써 보기 1) */
  isPickOpen: boolean;
  onOpenPick: () => void;
  onClosePick: () => void;
  /** 고른 기술과 나란히 보기로(고르기 시트 주소를 바꿔 끼운다) */
  onPick: (id: string) => void;
  /** 고르기 시트 맨 위 후보: 오늘 기록한 기술 → 최근 본 기술 */
  pickCandidates: PickCandidates;
  /** 시트에서 다른 기술 상세로(시트 주소를 바꿔 끼운다) */
  onSwitchTechnique: (id: string) => void;
  /** 최근 메모 고치기(스펙 8-5). 그 「내 메모」 카드 뒷면도 바뀐다 */
  onEditMemo: (note: TechniqueNote, memo: string) => void;
  /** 이 기술의 열린 내 질문(origin 'mine', 스펙 12 4장). 가이드 질문은 각 묶음의 담김 표시로 이미 보인다 */
  ownQuestions: InstructorQuestion[];
  /** 「내 말로 질문 적기」: 이 기술의 질문으로 담는 시트 */
  onWriteQuestion: () => void;
  onEditQuestion: (question: InstructorQuestion) => void;
  /** 내 질문 「답 들었어요」: 홈과 같은 답 적기 시트(7차 써 보기 6) */
  onAnswerQuestion: (question: InstructorQuestion) => void;
  /** 이 기술의 답 적힌 질문(출처 상관없이, 새로 들은 것이 위, 스펙 14 4장) */
  answeredQuestions: InstructorQuestion[];
  onEditAnswer: (question: InstructorQuestion) => void;
  /** 홈 「들은 답」 시트의 기술 링크로 왔으면 true. 「들은 답」 카드로 스크롤한다(7차 써 보기 4). 다른 이동은 맨 위 */
  isAnswersFocused: boolean;
  /** 스크롤을 맞췄다(한 번만) */
  onAnswersFocused: () => void;
}

/**
 * 기술 상세(스펙 7-2, `7-1`·`7-2`·`7-4` 그림).
 *
 * 이름 → 영상과 영상 도구 → 한눈에 카드(한 줄·핵심 감각·낱말 풀이) → [안전 high면 안전 한 줄] → [자세히 | 내 메모 | 이력].
 * - 영상과 「무엇인지」 한 줄만 안전 줄보다 위다. 하는 법(단계)은 자세히 탭 안이라 여전히 안전 아래다
 *   (2026-12-12 Z씨 결정 1, 기획서 「새 기능 5」의 「하는 법보다 안전이 먼저」).
 * - 「가이드」와 「표준」 탭은 「자세히」 하나(결정 2). 가이드가 있으면 요약 → 가이드 본문, 없으면 설명 → 표준 단계.
 *   가이드가 있으면 `techniques.ts`의 짧은 표준 단계는 보이지 않는다(출처 달린 단계와 겹쳐 헷갈림). 「단계」 카드도 가이드 단계를 쓴다(10차 써 보기 4, `lib/step-card-view`).
 * - 화면 글의 괄호 속 한자·가나는 숨긴다(`hideHanjaInParens`). 원본은 그대로.
 */
/** 상세 꼬리표(2차 손질 3): 분류·입문은 옅은 바탕에 보조 글자, 「내 기록 N번」만 남색 글자 + 남색 1px 테두리(다른 종류로 보이게) */
const INFO_TAG = { backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)' } as const;
const RECORD_TAG = MINE_TAG;
/** 「들은 답」에서 바로 보이는 줄 수(스펙 14 4장, 홈 물을 것과 같은 3) */
const VISIBLE_ANSWERS = 3;

/** 안전 줄(시합 금지·관절기). 붉은 아이콘이 이 화면의 유일한 포인트 색이다 */
function SafetyLine({ title, description }: { title: string; description: string }) {
  return (
    <HStack gap={2} vAlign="start" role="note">
      <Icon icon="warning" color="red" />
      <VStack gap={0}>
        <Text weight="bold">{title}</Text>
        <Text>{description}</Text>
      </VStack>
    </HStack>
  );
}

export default function Detail({
  tech,
  reps,
  notes,
  autoplayVideo,
  onOpenTechnique,
  onOpenGlossary,
  isCompareOpen,
  onOpenCompare,
  onCloseCompare,
  compareWith,
  isPickOpen,
  onOpenPick,
  onClosePick,
  onPick,
  pickCandidates,
  onSwitchTechnique,
  onEditMemo,
  isQueued,
  onToggleQuestion,
  ownQuestions,
  onWriteQuestion,
  onEditQuestion,
  onAnswerQuestion,
  answeredQuestions,
  onEditAnswer,
  isAnswersFocused,
  onAnswersFocused,
}: DetailProps) {
  const level = GUIDE_SAFETY_LEVEL[tech.id];
  const hasGuide = level !== undefined;
  const answeredRows = (list: InstructorQuestion[]) =>
    list.map((q, i) => (
      <VStack key={q.id} gap={3}>
        {i > 0 ? <Divider /> : null}
        <VStack gap={1}>
          <Text type="supporting">{q.text}</Text>
          <Text style={ANSWER_TEXT}>{q.answer}</Text>
          {q.answeredAt !== undefined ? <Text type="supporting">{formatMonthDay(q.answeredAt)}에 들음</Text> : null}
        </VStack>
        <HStack hAlign="end">
          <Button label="고치기" variant="ghost" size="lg" onClick={() => onEditAnswer(q)} />
        </HStack>
      </VStack>
    ));
  const [tab, setTab] = useState('자세히');
  /** 「들은 답」 카드. 홈 「들은 답」 시트에서 기술 링크로 오면 여기로 스크롤한다 */
  const answersRef = useRef<HTMLDivElement>(null);
  const hasAnswers = answeredQuestions.length > 0;
  useEffect(() => {
    if (!isAnswersFocused) return;
    onAnswersFocused();
    if (!hasAnswers) return;
    // 카드는 「자세히」 탭에 있다. 위쪽 가이드 본문이 지연 로딩이라 그려지기를 기다리며 따라간다
    setTab('자세히');
    followMainToElement(() => answersRef.current);
  }, [isAnswersFocused, onAnswersFocused, hasAnswers]);
  const [term, setTerm] = useState<TermHit | null>(null);
  /**
   * 단계를 읽으며 영상 보기(10차 써 보기 5, PO 결정). 「들어가는 법」 칸이 화면에 보이는 동안 영상을 화면 위에 붙이고,
   * 단계 옆 「영상에서 보기」는 그 단계 자리로 보낸다(칩을 누른 것과 같다)
   */
  const [stepsArea, setStepsArea] = useState<HTMLElement | null>(null);
  const [isStepsInView, setStepsInView] = useState(false);
  useEffect(() => {
    if (stepsArea === null || typeof IntersectionObserver === 'undefined') {
      setStepsInView(false);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => setStepsInView(entry?.isIntersecting === true));
    observer.observe(stepsArea);
    return () => observer.disconnect();
  }, [stepsArea]);
  const [jump, setJump] = useState<{ label: string; seq: number } | undefined>(undefined);
  const videoStepLabels = tech.videoId === undefined ? [] : marksFor(tech.videoId).steps.map((m) => m.label);
  const showInVideo = (label: string) => setJump((j) => ({ label, seq: (j?.seq ?? 0) + 1 }));
  const latest = notes[0];
  const recordTag = recordCountLabel(reps, 'tag');
  const subLine = headerSubLine(tech);
  /** 메모 고치기 시트. 열 때마다 새로 그린다 */
  const [memoEdit, setMemoEdit] = useState<{ key: number; isOpen: boolean }>({ key: 0, isOpen: false });
  const isJointLock = tech.category === 'kansetsu-waza';
  const ask = { isQueued, onToggleQuestion };
  // 가이드 없는 기술의 한 줄: description 첫 문장(끝 어미만 해요체). 설명이 없으면 카드가 없다
  const plainGlance = hasGuide ? undefined : glanceFromTechnique(tech);
  const description = tech.description === undefined ? undefined : hideHanjaInParens(tech.description);
  const confusable = confusableOf(tech.id);
  const others = confusable === undefined ? [] : orderedFor(confusable, tech.id).slice(1).map((id) => byId(id)?.ko ?? id);
  /**
   * 비교 시트에 띄울 묶음. 고른 짝이 없으면 헷갈리는 기술 묶음. 고른 짝이 같은 묶음에 있으면 그 묶음을 그 기술이 골린 채로,
   * 묶음 밖이면 두 기술만의 기본 비교(10차 써 보기 1)
   */
  const pairOther = compareWith === undefined ? undefined : byId(compareWith);
  const sheet: { group: ConfusableGroup; initialSelected?: string; isPair: boolean } | undefined =
    pairOther === undefined
      ? confusable === undefined
        ? undefined
        : { group: confusable, isPair: false }
      : confusable !== undefined && confusable.ids.includes(pairOther.id)
        ? { group: confusable, initialSelected: pairOther.id, isPair: false }
        : {
            group: { ids: [tech.id, pairOther.id], differences: [], ask: pairAsk(tech.ko, pairOther.ko) },
            isPair: true,
          };

  return (
    <VStack gap={5}>
      {/* 이름 덩어리: 그림 칸은 기술 카드와 같은 56px, 꼬리표는 이름 바로 아래 8px(스펙 13 1-1). 첫 화면에 영상 아래 줄이 더 든다 */}
      <VStack gap={2}>
        <HStack gap={3} vAlign="center">
          <TechniqueMark tech={tech} />
          <VStack gap={1}>
            <Heading level={1}>{tech.ko}</Heading>
            {/* 일본어 읽기 · 도장에서 부르는 이름 한 줄(3차 써 보기 Z씨 결정 9). 한자·로마자는 자세히 맨 아래 「다른 이름」(기술 찾아보기 2차 4).
                320에서도 말줄임 없이 줄바꿈 */}
            {subLine !== null ? <Text type="supporting">{subLine}</Text> : null}
          </VStack>
        </HStack>

        <HStack gap={2} wrap="wrap">
          <Token label={`${groupOf(tech.category)} · ${CATEGORY_LABEL[tech.category]}`} style={INFO_TAG} />
          {tech.isCore === true ? <Token label="입문" style={INFO_TAG} /> : null}
          {recordTag !== null ? <Token label={recordTag} style={RECORD_TAG} /> : null}
        </HStack>
      </VStack>

      {/* 안전 줄: 상자 없이 붉은 아이콘(포인트 c) + 본문 글자(스펙 10 2-4) */}
      {tech.isForbidden === true ? (
        <SafetyLine title="현재 시합에서 금지된 기술이에요" description="눈으로만 익히고 따라 하지 마세요." />
      ) : isJointLock ? (
        <SafetyLine title="관절을 다치기 쉬운 기술이에요" description="반드시 지도자의 지도 아래에서만 연습하세요." />
      ) : null}

      {tech.nameNote !== undefined ? (
        <Banner status="info" collapsible={false} title="이름 확인이 필요해요" description={tech.nameNote} />
      ) : null}

      {tech.videoId !== undefined ? (
        <VideoPlayer
          videoId={tech.videoId}
          title={`${tech.ko} 시연 영상`}
          autoplay={autoplayVideo}
          isSuspended={isCompareOpen}
          jumpRequest={jump}
          // 부모 간격은 이 VStack의 gap={5}, 스크롤 칸 안쪽 여백은 App의 LayoutContent padding={4}
          sticky={{ isActive: isStepsInView && tab === '자세히', parentGap: 'var(--spacing-5)', scrollPadding: 'var(--spacing-4)' }}
        />
      ) : null}

      {/* 한눈에 카드. 가이드가 있으면 가이드 덩어리에서(기술 목록에서 미리 받아 둔다). 자리표시는 카드 높이쯤 */}
      {hasGuide ? (
        <Suspense fallback={<Skeleton height={APP_TOKENS.skeletonMedium} />}>
          <GuideGlance tech={tech} onOpenTerm={setTerm} />
        </Suspense>
      ) : plainGlance !== undefined ? (
        <GlanceCard
          line={hideHanjaInParens(plainGlance)}
          terms={termsIn([plainGlance, tech.description ?? ''])}
          onOpenTerm={setTerm}
        />
      ) : null}

      {/* 헷갈리는 기술(스펙 7-4): 「한눈에」 카드 바로 아래(S씨 써 보기 8, 아래에 묻혀 못 찾았다). 묶음에 든 기술만.
          그 아래 「다른 기술과 비교」(10차 써 보기 1): 앱이 정한 짝이 아니라 내가 헷갈리는 짝. 모든 기술에 있다 */}
      <Card padding={0} elevation="low">
        <List hasDividers>
          {confusable !== undefined ? (
            <ListItem
              label="헷갈리는 기술"
              description={`${josa(others.join(' · '), '과', '와')} 나란히 보기`}
              startContent={<Icon icon="viewColumns" color="secondary" />}
              endContent={<Icon icon="chevronRight" color="secondary" />}
              onClick={onOpenCompare}
            />
          ) : null}
          <ListItem
            label="다른 기술과 비교"
            description="내가 고른 기술과 나란히 보기"
            startContent={<Icon icon="search" color="secondary" />}
            endContent={<Icon icon="chevronRight" color="secondary" />}
            onClick={onOpenPick}
          />
        </List>
      </Card>

      {/* 안전 high: 한눈에 카드(와 헷갈리는 기술 줄) 아래 노란 머리 + 한 줄 요약(스펙 7-2). 누르면 받는 쪽 단계.
          하는 법(자세히 탭)보다는 위다. 자리표시는 접힌 카드 높이(버튼 높이의 2.5배쯤). */}
      {level === 'high' ? (
        <Suspense fallback={<Skeleton height={APP_TOKENS.skeletonShort} />}>
          <GuideSafetyTop tech={tech} />
        </Suspense>
      ) : null}

      <TabList value={tab} onChange={setTab} layout="fill" size="lg">
        <Tab value="자세히" label="자세히" />
        <Tab value="내 메모" label="내 메모" />
        <Tab value="이력" label="이력" />
      </TabList>

      {/* 자세히: 첫 문단이 요약(가이드) 또는 설명, 그 아래 가이드 본문(들어가는 법만 펼침) 또는 표준 단계 */}
      {tab === '자세히' && hasGuide ? (
        <Suspense fallback={<Skeleton height={APP_TOKENS.skeletonMedium} />}>
          <VStack gap={4}>
            <GuideSummary tech={tech} />
            <GuideBody
              tech={tech}
              onOpenTechnique={onOpenTechnique}
              onOpenTerm={setTerm}
              onStepsArea={setStepsArea}
              videoStepLabels={videoStepLabels}
              onShowInVideo={tech.videoId === undefined ? undefined : showInVideo}
              {...ask}
            />
          </VStack>
        </Suspense>
      ) : null}

      {tab === '자세히' && !hasGuide ? (
        <VStack gap={4}>
          {/* 가이드가 없는 기술의 표준 설명도 용어에 점선 밑줄(항목마다 처음, 복습 흐름 8) */}
          {description !== undefined ? (
            <TermText segments={createTermMarker()(description)} onOpenTerm={setTerm} />
          ) : null}
          {tech.steps.length > 0 ? (
            <VStack gap={4} ref={setStepsArea}>
              <StepList
                steps={tech.steps.map((step) => ({
                  key: step,
                  label: <TermSegments segments={createTermMarker()(step)} onOpenTerm={setTerm} />,
                }))}
              />
              <List hasDividers header={<Text type="label">자주 하는 실수</Text>}>
                {tech.mistakes.map((mistake) => (
                  <ListItem key={mistake} label={mistake} />
                ))}
              </List>
            </VStack>
          ) : (
            // 표준 설명은 공신력 있는 출처 기반으로만 싣는다. 없으면 없다고 말한다.
            <VStack gap={1}>
              <Text color="secondary">아직 확인된 설명이 없어요.</Text>
              <Text type="supporting">
                출처를 확인한 기술부터 가이드를 채우고 있어요. 그동안 사범님께 배운 대로 내 메모에 적으면 그게 카드가 돼요.
              </Text>
            </VStack>
          )}
        </VStack>
      ) : null}

      {/* 들은 답(스펙 14 4장, 7차 써 보기 4): 이 기술의 답 적힌 질문. 「내가 물어볼 것」 상자 맨 아래에 있어 찾기 어려워
          따로 흰 카드로 그 위에 둔다(답이 있을 때만). 셋보다 많으면 새것 셋만 두고 접는다 */}
      {tab === '자세히' && hasAnswers ? (
        <Card elevation="low" padding={4} ref={answersRef}>
          <VStack gap={3}>
            <Text type="label">들은 답</Text>
            {answeredRows(answeredQuestions.slice(0, VISIBLE_ANSWERS))}
            {answeredQuestions.length > VISIBLE_ANSWERS ? (
              <Collapsible
                defaultIsOpen={false}
                trigger={<Text type="label">들은 답 {answeredQuestions.length - VISIBLE_ANSWERS}개 더 보기</Text>}
              >
                <VStack gap={3}>
                  <Divider />
                  {answeredRows(answeredQuestions.slice(VISIBLE_ANSWERS))}
                </VStack>
              </Collapsible>
            ) : null}
          </VStack>
        </Card>
      ) : null}

      {/* 내가 물어볼 것(스펙 12 4장): 본문 아래, 다른 이름 위. 가이드가 있든 없든 모든 기술에 있다.
          줄마다 「고치기」와 홈과 같은 「답 들었어요」(7차 써 보기 6) */}
      {tab === '자세히' ? (
        <Card elevation="low" padding={4}>
          <VStack gap={3}>
            <Text type="label">내가 물어볼 것</Text>
            {ownQuestions.map((q, i) => (
              <VStack key={q.id} gap={3}>
                {i > 0 ? <Divider /> : null}
                <Text>{q.text}</Text>
                <HStack gap={2} hAlign="end" vAlign="center" wrap="wrap">
                  <Button label="고치기" variant="ghost" size="lg" onClick={() => onEditQuestion(q)} />
                  <Button label="답 들었어요" variant="secondary" size="lg" onClick={() => onAnswerQuestion(q)} />
                </HStack>
              </VStack>
            ))}
            <HStack>
              <Button label="내 말로 질문 적기" variant="secondary" size="lg" onClick={onWriteQuestion} />
            </HStack>
          </VStack>
        </Card>
      ) : null}

      {/* 다른 이름: 한자 · 로마자. 찾기는 이 이름으로도 된다(기술 찾아보기 2차 4) */}
      {tab === '자세히' && otherNamesLine(tech) !== '' ? (
        <VStack gap={1}>
          <Text type="label">다른 이름</Text>
          <Text color="secondary">{otherNamesLine(tech)}</Text>
        </VStack>
      ) : null}

      {tab === '내 메모' ? (
        latest === undefined ? (
          <Text color="secondary">아직 없어요. 도장에서 배우고 정리하면 내가 쓴 문장이 여기 남아요.</Text>
        ) : (
          <VStack gap={1}>
            <HStack hAlign="between" vAlign="start" gap={2}>
              <Text>{latest.memo}</Text>
              {/* 적은 문장을 고칠 곳(스펙 8-5) */}
              <Button
                label="고치기"
                variant="ghost"
                size="lg"
                onClick={() => setMemoEdit((m) => ({ key: m.key + 1, isOpen: true }))}
              />
            </HStack>
            <Text type="supporting">{formatKoreanDate(latest.date)}에 쓴 거예요</Text>
            <MemoEditSheet
              key={memoEdit.key}
              isOpen={memoEdit.isOpen}
              techniqueName={tech.ko}
              memo={latest.memo}
              date={latest.date}
              onSave={(memo) => {
                onEditMemo(latest, memo);
                setMemoEdit((m) => ({ ...m, isOpen: false }));
              }}
              onClose={() => setMemoEdit((m) => ({ ...m, isOpen: false }))}
            />
          </VStack>
        )
      ) : null}

      {/* 3개월 전 메모와 지금 메모를 나란히 보면 성장이 체감된다 — 재방문 이유 */}
      {tab === '이력' ? (
        <List hasDividers>
          {notes.length > 0 ? (
            notes.map((note) => (
              <ListItem key={`${note.date}-${note.memo}`} label={note.memo} description={formatKoreanDate(note.date)} />
            ))
          ) : (
            <ListItem label="아직 없어요" isDisabled />
          )}
        </List>
      ) : null}

      {tech.escapeVideoId !== undefined ? (
        <VStack gap={2}>
          <Heading level={2}>이 누르기에서 빠져나오려면</Heading>
          <Text type="supporting">눌린 쪽에서 어떻게 빠져나오는지 보여 주는 영상이에요.</Text>
          <VideoPlayer videoId={tech.escapeVideoId} title={`${tech.ko} 탈출법 영상`} autoplay={false} />
        </VStack>
      ) : null}

      {sheet !== undefined ? (
        <BottomSheet
          isOpen={isCompareOpen}
          onOpenChange={(open) => {
            if (!open) onCloseCompare();
          }}
          label={sheet.isPair ? '나란히 보기' : '헷갈리는 기술'}
          height="tall"
          purpose="info"
        >
          {isCompareOpen ? (
            <Suspense fallback={<Skeleton height={APP_TOKENS.skeletonTall} />}>
              <CompareSheet
                key={compareWith ?? 'group'}
                group={sheet.group}
                openedId={tech.id}
                initialSelected={sheet.initialSelected}
                isPair={sheet.isPair}
                autoplayVideo={autoplayVideo}
                isQueued={isQueued}
                onToggleQuestion={onToggleQuestion}
                onGoToTechnique={onSwitchTechnique}
              />
            </Suspense>
          ) : null}
        </BottomSheet>
      ) : null}

      <BottomSheet
        isOpen={isPickOpen}
        onOpenChange={(open) => {
          if (!open) onClosePick();
        }}
        label="다른 기술과 비교"
        height="tall"
        purpose="info"
      >
        {isPickOpen ? <ComparePickSheet tech={tech} candidates={pickCandidates} onPick={onPick} /> : null}
      </BottomSheet>

      <TermSheet
        hit={term}
        onClose={() => setTerm(null)}
        onOpenGlossary={() => {
          setTerm(null);
          onOpenGlossary();
        }}
      />
    </VStack>
  );
}

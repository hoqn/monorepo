import { useEffect, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { DIFFERENCE_FIELD_LABEL, orderedFor, type ConfusableGroup } from '../data/confusables';
import { collectSources, guideFor } from '../data/technique-guides';
import { byId } from '../data/techniques';
import { hideHanjaInParens } from '../lib/glance';
import { josa } from '../lib/josa';
import { compareLayout, missingNote, noDifferenceNote } from '../lib/compare';
import { STAGES, stageSteps, withoutStageHead } from '../lib/compare-pick';
import VideoPlayer from '../components/VideoPlayer';
import SourceLinks from './SourceLinks';
import type { AskProps } from './Guide';

/** 비교 줄 한 칸. 가이드가 없거나 그 칸이 비었으면 비어 있다고 말한다(설명을 지어내지 않는다) */
interface Facts {
  glance?: string;
  kuzushi?: string;
  kake?: string;
}

/**
 * 비교에 쓰는 칸은 출처 달린 가이드 원문뿐이다. 가이드 없는 기술의 `description`은 출처가 없어 쓰지 않는다.
 * 「거는 곳」은 단계 중 「걸기」로 시작하는 문장(가이드 단계 머리말 규칙).
 */
function factsOf(techniqueId: string): Facts {
  const guide = guideFor(techniqueId);
  if (guide === undefined) return {};
  const kake = guide.entry.steps.find((s) => s.startsWith('걸기'));
  return {
    glance: hideHanjaInParens(guide.glance),
    kuzushi: guide.entry.kuzushi === null ? undefined : hideHanjaInParens(guide.entry.kuzushi),
    kake: kake === undefined ? undefined : hideHanjaInParens(kake),
  };
}

const EMPTY = '출처 있는 설명이 아직 없어요';

/**
 * 키가 작은 화면(320×568, 375×667 등). 영상 덩어리(영상·막대·바로 가기·도구 줄, 320에서 약 270px)가 「무엇이 다른지」
 * 첫 문장을 첫 화면 밖으로 밀어내므로 이때만 카드를 영상 위로 올린다. 375×812·390×844 같은 키 큰 화면은 그대로
 * 고르기 → 영상 → 무엇이 다른지(Z씨 결정, 2차 2 후속). 간격·영상 높이만 줄여서는 업어치기 묶음이 159px 모자랐다.
 */
const SHORT_QUERY = '(max-height: 740px)';

function useIsShort(): boolean {
  const [isShort, setIsShort] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia(SHORT_QUERY).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(SHORT_QUERY);
    const update = () => setIsShort(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isShort;
}
/** 출처 있는 가이드가 있는 기술. 비교 줄은 이런 기술이 둘 이상일 때만 보인다(기술 찾아보기 2차 2) */
const hasSource = (id: string) => guideFor(id) !== undefined;

function CompareRow({ label, ids, selected, pick }: {
  label: string;
  ids: string[];
  selected: string;
  pick: (f: Facts) => string | undefined;
}) {
  return (
    <VStack gap={2}>
      <Text type="label">{label}</Text>
      {ids.map((id) => {
        const tech = byId(id);
        const value = pick(factsOf(id));
        const isSelected = id === selected;
        return (
          <VStack key={id} gap={0}>
            <Text type="supporting" weight={isSelected ? 'bold' : undefined}>
              {tech?.ko ?? id}
            </Text>
            {value !== undefined ? (
              <Text weight={isSelected ? 'bold' : undefined}>{value}</Text>
            ) : (
              <Text color="secondary">{EMPTY}</Text>
            )}
          </VStack>
        );
      })}
    </VStack>
  );
}

/**
 * 헷갈리는 기술 나란히 보기(스펙 7-4, `7-6` 그림). 시트 본문만. 가이드 원문을 쓰므로 가이드 덩어리와 함께 지연 로딩한다.
 *
 * 고르기 → 고른 기술 영상 하나 → 무엇이 다른지(가이드 원문 + 출처) → 한 줄 · 무너뜨리기 방향 · 거는 곳(고른 기술 굵게,
 * 출처 있는 기술이 둘 이상일 때만, 그 기술들만) → 설명 없는 기술 이름을 모은 한 줄 →
 * 사범님께 물어보기 → 「(고른 기술) 상세로 가기」.
 * 키가 작은 화면(높이 740 이하)에서는 「무엇이 다른지」가 영상 위로 온다(useIsShort).
 * 영상은 한 번에 하나다(두 개를 같이 틀면 소리·데이터가 겹친다). 상세 영상은 시트가 떠 있는 동안 쉰다.
 */
export default function CompareSheet({
  group,
  openedId,
  initialSelected,
  isPair = false,
  autoplayVideo,
  isQueued,
  onToggleQuestion,
  onGoToTechnique,
}: AskProps & {
  group: ConfusableGroup;
  openedId: string;
  /** 처음 고른 기술(「다른 기술과 비교」로 고른 짝이 같은 묶음에 있을 때). 없으면 연 기술 */
  initialSelected?: string;
  /**
   * 내가 고른 짝(10차 써 보기 1). 헷갈리는 기술 묶음 밖의 짝이라 출처 있는 차이 문장이 없다.
   * 「무엇이 다른지」 대신 두 기술의 단계(무너뜨리기·짓기·걸기)를 나란히 보이는 기본 비교, 비교 줄은 「한 줄」만
   */
  isPair?: boolean;
  autoplayVideo: boolean;
  onGoToTechnique: (id: string) => void;
}) {
  const ids = orderedFor(group, openedId);
  const [selected, setSelected] = useState(initialSelected ?? openedId);
  const tech = byId(selected);
  const queued = isQueued(openedId, group.ask);
  const { rowIds, missingIds } = compareLayout(ids, hasSource);
  const missing = missingNote(missingIds.map((id) => byId(id)?.ko ?? id));
  // 개발 서버 화면 확인용: 차이 문장이 없는 묶음을 흉내 낸다(`shoot-browse.mjs compare`, 공개 빌드에는 없다)
  const differences = import.meta.env.DEV && window.__JUDO_TEST_NO_DIFFERENCES__ === true ? [] : group.differences;

  const isShort = useIsShort();
  const video = tech?.videoId !== undefined ? (
    // 높이 상한: 키 작은 화면에서 시트 아래 비교 줄까지 덜 밀리게(375×812는 그대로, VideoPlayer `maxHeight`)
    <VideoPlayer
      key={tech.videoId}
      videoId={tech.videoId}
      title={`${tech.ko} 시연 영상`}
      autoplay={autoplayVideo}
      maxHeight="24svh"
    />
  ) : (
    <Card elevation="low" padding={4}>
      <Text color="secondary">{josa(tech?.ko ?? selected, '은', '는')} 아직 영상이 없어요</Text>
    </Card>
  );
  // 무엇이 다른지는 고르기·영상 덩어리 바로 아래(Z씨 결정, 2차 2 후속). 375에서 시트를 열면 첫 문장까지 보인다.
  // 키가 작은 화면에서는 영상 위로(useIsShort). 흰 카드 하나, 다른 점 사이 나누는 줄(스펙 11 2-8)
  const diffCard = (
    <Card elevation="low" padding={4}>
      <VStack gap={3}>
        <Text weight="bold">무엇이 다른지</Text>
        {differences.length > 0 ? (
          differences.map((d, i) => (
            <VStack key={d.text} gap={3}>
              {i > 0 ? <Divider /> : null}
              <VStack gap={1}>
                <Text>{hideHanjaInParens(d.text)}</Text>
                <Text type="supporting">
                  {byId(d.techniqueId)?.ko ?? d.techniqueId} 가이드 · {DIFFERENCE_FIELD_LABEL[d.field]}
                </Text>
                <SourceLinks sources={collectSources(d.sourceIds)} />
              </VStack>
            </VStack>
          ))
        ) : (
          <Text color="secondary">{noDifferenceNote(rowIds)}</Text>
        )}
      </VStack>
    </Card>
  );

  /**
   * 기본 비교(고른 짝): 단계 머리말마다 두 기술의 그 단계 글(가이드 원문, 괄호 속 한자만 숨김). 가이드가 없거나 그 단계가 없으면 비어 있다고.
   * 「무엇이 다른지」 자리(영상 아래, 키 작은 화면은 영상 위)에 둔다
   */
  const hasAnyGuide = ids.some(hasSource);
  const stagesCard = !hasAnyGuide ? (
    <Card elevation="low" padding={4}>
      <Text color="secondary">{noDifferenceNote([])}</Text>
    </Card>
  ) : (
    <Card elevation="low" padding={4}>
      <VStack gap={3}>
        <Text weight="bold">단계 나란히</Text>
        <Text type="supporting">두 기술을 맞대어 말한 출처는 아직 없어요. 단계를 나란히 견줘 봐요.</Text>
        {STAGES.map((stage, i) => (
          <VStack key={stage} gap={3}>
            {i > 0 ? <Divider /> : null}
            <VStack gap={2}>
              <Text type="label">{stage}</Text>
              {ids.map((id) => {
                const guide = guideFor(id);
                const lines = guide === undefined ? [] : stageSteps(guide.entry.steps)[stage];
                const isSelected = id === selected;
                return (
                  <VStack key={id} gap={0}>
                    <Text type="supporting" weight={isSelected ? 'bold' : undefined}>
                      {byId(id)?.ko ?? id}
                    </Text>
                    {lines.length > 0 ? (
                      lines.map((line) => (
                        <Text key={line} weight={isSelected ? 'bold' : undefined}>
                          {hideHanjaInParens(withoutStageHead(line))}
                        </Text>
                      ))
                    ) : (
                      <Text color="secondary">{guide === undefined ? EMPTY : '이 단계 설명이 따로 없어요'}</Text>
                    )}
                  </VStack>
                );
              })}
            </VStack>
          </VStack>
        ))}
        {rowIds.length > 0 ? <SourceLinks sources={collectSources(rowIds.flatMap((id) => guideFor(id)?.entry.sourceIds ?? []))} /> : null}
      </VStack>
    </Card>
  );
  const topCard = isPair ? stagesCard : diffCard;

  return (
    <VStack gap={5} padding={4}>
      <Heading level={2}>{isPair ? '나란히 보기' : '헷갈리는 기술'}</Heading>

      {/* 고르기. SegmentedControl은 lg도 누르는 높이가 모자라 칩(lg, 44 이상)으로. 이름이 길어 폭 320에서도 줄바꿈된다 */}
      <HStack gap={2} wrap="wrap" role="group" aria-label="비교할 기술">
        {ids.map((id) => (
          <ToggleButton
            key={id}
            label={byId(id)?.ko ?? id}
            size="lg"
            isPressed={id === selected}
            onPressedChange={(on) => {
              if (on) setSelected(id);
            }}
          />
        ))}
      </HStack>

      {isShort ? topCard : null}
      {video}
      {isShort ? null : topCard}

      {rowIds.length > 0 ? (
        <>
          <CompareRow label="한 줄" ids={rowIds} selected={selected} pick={(f) => f.glance} />
          {/* 고른 짝은 위 단계 나란히에 무너뜨리기·걸기가 이미 있다 */}
          {isPair ? null : (
            <>
              <CompareRow label="무너뜨리기 방향" ids={rowIds} selected={selected} pick={(f) => f.kuzushi} />
              <CompareRow label="거는 곳" ids={rowIds} selected={selected} pick={(f) => f.kake} />
            </>
          )}
        </>
      ) : null}
      {missing !== null ? <Text color="secondary">{missing}</Text> : null}

      <Card elevation="low" padding={3}>
        <VStack gap={2}>
          <Text type="label">사범님께 물어보기</Text>
          <Text>{group.ask}</Text>
          <HStack>
            <ToggleButton
              label={queued ? '물어볼 목록에 있어요' : '물어볼 목록에 담기'}
              size="lg"
              isPressed={queued}
              icon={queued ? <Icon icon="check" /> : undefined}
              onPressedChange={(next) => onToggleQuestion(openedId, group.ask, next)}
            >
              {queued ? '물어볼 목록에 있어요' : '물어볼 목록에 담기'}
            </ToggleButton>
          </HStack>
        </VStack>
      </Card>

      {selected !== openedId && tech !== undefined ? (
        <Button
          label={`${tech.ko} 상세로 가기`}
          variant="ghost"
          size="lg"
          width="100%"
          onClick={() => onGoToTechnique(selected)}
        />
      ) : null}
    </VStack>
  );
}

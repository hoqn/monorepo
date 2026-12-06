import { useMemo, useState, type ReactNode } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Banner } from '@astryxdesign/core/Banner';
import { Token } from '@astryxdesign/core/Token';
import { SelectableCard } from '@astryxdesign/core/SelectableCard';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { List, ListItem } from '@astryxdesign/core/List';
import { MOMENTS, type AppState, type Moment, type PlanContent, type PlanOrigin, type PlanPart } from '../types';
import { CORE_TECHNIQUES, byId, groupOf, searchTechniques } from '../data/techniques';
import type { PlanEntry } from '../lib/router';
import type { PlanQuestionDraft } from '../lib/questions';
import {
  GRIP_PRESETS,
  MOMENT_FORM,
  MOMENT_LABEL,
  ONE_BREATH,
  assembleSentence,
  easierSuggestion,
  evaluatePlan,
  gripHead,
  hasReached,
  missingSlot,
  momentReasonText,
  nextSuggestion,
  recommendMoment,
  selectActivePlan,
  sentenceLength,
  suggestContext,
} from '../lib/plan';
import {
  cuePart,
  followChoices,
  hasStandingGuide,
  isHighSafety,
  moveTechniqueOrder,
  originLine,
  questionsForPlan,
  triggerParts,
} from '../lib/plan-materials';
import FlowFrame from './FlowFrame';

interface PlanBuilderProps {
  /** 주소의 순간. 있으면 P2부터 */
  moment?: Moment;
  /** next·easier면 지금 계획의 제안 후보로 미리 채운다 */
  from?: PlanEntry;
  today: string;
  state: AppState;
  onExit: () => void;
  onObserve: () => void;
  onSave: (
    content: PlanContent,
    options: { origin: PlanOrigin; editedSentence?: string; questions: PlanQuestionDraft[] },
  ) => void;
}

/** 칩 몇 개를 먼저 보이나(설계 2-5: 6개 + 더 보기) */
const VISIBLE_CHIPS = 6;

type MineTarget = 'grip' | 'trigger' | 'response' | 'sentence';
type SearchTarget = 'technique' | 'follow';

const MINE_LABEL: Record<MineTarget, string> = {
  grip: '어디를 먼저 잡을지',
  trigger: '신호',
  response: '대응',
  sentence: '계획 문장',
};

/** 칸을 고친 뒤 재료에 맞춰 나머지 칸을 맞춘다(기술을 바꾸면 신호가 그 기술의 것으로, 1개면 자동 선택) */
function settle(content: PlanContent): PlanContent {
  const next: PlanContent = { ...content };
  if (next.moment === 'move' && next.techniqueId !== undefined) {
    next.cue = cuePart(next.techniqueId);
    const triggers = triggerParts(next.techniqueId);
    if (triggers.length === 0) {
      // 가이드 없는 기술: 「신호 없이 걸어 보기」가 기본(설계 3-3). 내가 쓴 신호가 있으면 그대로.
      if (next.trigger?.origin.kind !== 'mine') {
        next.shape = 'simple';
        next.trigger = undefined;
      }
    } else if (next.trigger?.origin.kind === 'guide' && next.trigger.origin.techniqueId !== next.techniqueId) {
      next.trigger = undefined;
    }
    if (next.shape === 'full' && next.trigger === undefined && triggers.length === 1) next.trigger = triggers[0];
  }
  if (next.moment === 'chain' || next.moment === 'defend') {
    next.cue = next.moment === 'chain' ? cuePart(next.techniqueId) : undefined;
  }
  return next;
}

function freshContent(moment: Moment, state: AppState, lastGrip: PlanPart | undefined): PlanContent {
  switch (moment) {
    case 'grip':
      return { kind: 'moment', moment, shape: 'full' };
    case 'move':
      return {
        kind: 'moment',
        moment,
        shape: 'full',
        grip: lastGrip,
        hasGripHead: lastGrip !== undefined && gripHead(lastGrip.text) !== null,
      };
    case 'chain': {
      // 첫 기술은 직전 move 계획의 기술이 기본(설계 2-5)
      const lastMove = [...state.plans].reverse().find((p) => p.moment === 'move' && p.techniqueId !== undefined);
      return chainWith(lastMove?.techniqueId);
    }
    case 'defend':
      // 대응 재료(내 상황 카드 뒷면·사범님 답)가 아직 없으면 「사범님께 묻기」가 기본(설계 3-3)
      return { kind: 'moment', moment, shape: 'ask' };
  }
}

function chainWith(techniqueId: string | undefined): PlanContent {
  const follow = followChoices(techniqueId)[0];
  return settle({
    kind: 'moment',
    moment: 'chain',
    shape: follow !== undefined || techniqueId === undefined ? 'full' : 'ask',
    techniqueId,
    techniqueOrigin: techniqueId !== undefined ? { kind: 'mine' } : undefined,
    followTechniqueId: follow?.to,
    followOrigin: follow?.origin,
  });
}

/**
 * 계획 만들기(설계 5장, 11-2). P1 순간 고르기 → P2 칩으로 문장 조립 → 확정.
 * 처음 5탭 이하, 제안 이어받기 1~2탭. 칸의 재료는 가이드 원문·내 기록·내 말에서만 온다.
 */
export default function PlanBuilder({ moment, from, today, state, onExit, onObserve, onSave }: PlanBuilderProps) {
  const active = selectActivePlan(state.plans);
  const ctx = useMemo(
    () => suggestContext(state.plans, state.planChecks, state.sessions, today),
    [state.plans, state.planChecks, state.sessions, today],
  );

  const initial = useMemo((): { content: PlanContent | null; origin: PlanOrigin } => {
    if ((from === 'next' || from === 'easier') && active !== undefined) {
      const verdict = evaluatePlan(active, state.planChecks, today);
      const suggestion =
        from === 'next'
          ? nextSuggestion(active, ctx)
          : easierSuggestion(active, verdict.kind === 'easier' ? verdict.reason : null, ctx);
      if (suggestion !== null) return { content: settle(suggestion.content), origin: suggestion.origin };
    }
    if (moment !== undefined) return { content: settle(freshContent(moment, state, ctx.lastGrip)), origin: 'builder' };
    return { content: null, origin: 'builder' };
    // 처음 한 번만 정한다(주소가 바뀌면 App이 key로 새로 그린다)
  }, []);

  const [content, setContentRaw] = useState<PlanContent | null>(initial.content);
  const [origin] = useState<PlanOrigin>(initial.origin);
  const [edited, setEdited] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [mine, setMine] = useState<{ target: MineTarget; text: string } | null>(null);
  const [search, setSearch] = useState<{ target: SearchTarget; query: string } | null>(null);

  const setContent = (next: PlanContent) => {
    if (next.moment !== content?.moment) setShowAll(false);
    setContentRaw(settle(next));
    setEdited(null);
  };

  const recommended = recommendMoment(state.plans, state.planChecks, today);
  // 「앞 순간이 되면 더 잘 붙어요」는 아직 안 된 첫 순간의 바로 뒤 카드에만 한 번(셋 다 붙으면 잔소리가 된다)
  const firstUnreached = MOMENTS.findIndex((x) => !hasReached(state.plans, state.planChecks, x));

  // ── P1 ──
  if (content === null) {
    return (
      <FlowFrame onExit={onExit} status="1 / 2" progress={{ value: 1, max: 2, label: '계획 만들기 진행' }}>
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={1} textWrap="balance">
              이번 주엔 어느 순간 하나만 잡을까요?
            </Heading>
            <Text type="supporting">나머지 순간은 버티기만 해도 돼요</Text>
          </VStack>
          <VStack gap={3}>
            {MOMENTS.map((m, i) => {
              const isRecommended = recommended.moment === m;
              const reason = isRecommended ? momentReasonText(recommended.reason) : null;
              const needsBefore = firstUnreached >= 0 && i === firstUnreached + 1;
              return (
                <SelectableCard
                  key={m}
                  label={MOMENT_LABEL[m]}
                  isSelected={false}
                  onChange={() => setContent(freshContent(m, state, ctx.lastGrip))}
                  padding={4}
                >
                  <VStack gap={1}>
                    <HStack gap={2} vAlign="center">
                      <Text type="large">
                        {i + 1} {MOMENT_LABEL[m]}
                      </Text>
                      {isRecommended ? <Token label="추천" color="blue" size="sm" /> : null}
                    </HStack>
                    <Text type="supporting">{MOMENT_FORM[m]}</Text>
                    {reason !== null ? <Text type="supporting">{reason}</Text> : null}
                    {needsBefore ? <Text type="supporting">앞 순간이 되면 더 잘 붙어요</Text> : null}
                  </VStack>
                </SelectableCard>
              );
            })}
          </VStack>
          <Button label="아직 모르겠어요 · 하얘지는 곳만 봐 두기" variant="ghost" size="lg" onClick={onObserve} />
        </VStack>
      </FlowFrame>
    );
  }

  // ── P2 ──
  const m = content.moment as Moment;
  const assembled = assembleSentence(content);
  const sentence = edited ?? assembled;
  const length = sentenceLength(sentence);
  const missing = missingSlot(content);
  const questions = questionsForPlan(content);
  const highIds = [content.techniqueId, m === 'chain' ? content.followTechniqueId : undefined].filter(
    (id): id is string => m !== 'defend' && isHighSafety(id),
  );

  const chips = (children: ReactNode) => (
    <HStack wrap="wrap" gap={2}>
      {children}
    </HStack>
  );
  const chip = (key: string, label: string, isPressed: boolean, onPress: () => void, extra?: ReactNode) => (
    <ToggleButton key={key} label={label} size="lg" isPressed={isPressed} onPressedChange={() => onPress()}>
      {extra !== undefined ? (
        <HStack gap={1} vAlign="center">
          {label}
          {extra}
        </HStack>
      ) : (
        label
      )}
    </ToggleButton>
  );
  const slot = (title: string, body: ReactNode, note?: ReactNode) => (
    <VStack gap={2}>
      <Text type="label">{title}</Text>
      {body}
      {note}
    </VStack>
  );
  // 안전 표시는 내가 거는 기술에만. 상대가 거는 기술(공격받을 때)에 붙이면 뜻이 바뀐다.
  const safetyToken = (id: string) =>
    m !== 'defend' && isHighSafety(id) ? <Token label="안전 먼저" color="orange" size="sm" /> : undefined;

  /** 기술 칩. 고른 기술이 목록 밖(검색)이면 맨 앞에 붙인다. */
  const techniqueChips = (
    order: string[],
    selected: string | undefined,
    onPick: (id: string) => void,
    withSearch = true,
  ) => {
    const list = selected !== undefined && !order.includes(selected) ? [selected, ...order] : order;
    const shown = showAll ? list : list.slice(0, VISIBLE_CHIPS);
    return chips(
      <>
        {shown.map((id) => chip(id, byId(id)?.ko ?? id, selected === id, () => onPick(id), safetyToken(id)))}
        {!showAll && list.length > VISIBLE_CHIPS ? (
          <Button label="더 보기" variant="ghost" size="lg" onClick={() => setShowAll(true)} />
        ) : null}
        {withSearch ? (
          <Button
            label="다른 기술"
            variant="ghost"
            size="lg"
            onClick={() => setSearch({ target: 'technique', query: '' })}
          />
        ) : null}
      </>,
    );
  };

  const moveOrder = moveTechniqueOrder(state.sessions, today);

  const slots: ReactNode = (() => {
    switch (m) {
      case 'grip':
        return slot(
          '어디를 먼저?',
          chips(
            <>
              {GRIP_PRESETS.map((p) =>
                chip(
                  p.id,
                  p.chip,
                  content.grip?.origin.kind === 'preset' && content.grip.origin.presetId === p.id,
                  () =>
                    setContent({
                      ...content,
                      shape: 'full',
                      grip: { text: p.text, origin: { kind: 'preset', presetId: p.id } },
                    }),
                ),
              )}
              {chip('mine', '내 말로', content.grip?.origin.kind === 'mine', () =>
                setMine({ target: 'grip', text: content.grip?.text ?? '' }),
              )}
            </>,
          ),
          <Text type="supporting">어느 쪽이 맞는지는 사범님께 물어볼게요</Text>,
        );
      case 'move': {
        const triggers = triggerParts(content.techniqueId);
        const tech = content.techniqueId !== undefined ? byId(content.techniqueId) : undefined;
        const noGuide = content.techniqueId !== undefined && triggers.length === 0;
        return (
          <>
            {content.grip !== undefined && gripHead(content.grip.text) !== null ? (
              <HStack>
                <ToggleButton
                  label={`앞에 붙이기: ${gripHead(content.grip.text)}`}
                  size="lg"
                  isPressed={content.hasGripHead === true}
                  onPressedChange={(on) => setContent({ ...content, hasGripHead: on })}
                />
              </HStack>
            ) : null}
            {slot(
              '어떤 기술을?',
              techniqueChips(moveOrder, content.techniqueId, (id) =>
                setContent({
                  ...content,
                  techniqueId: id,
                  techniqueOrigin: undefined,
                  shape: 'full',
                  trigger: undefined,
                }),
              ),
            )}
            {content.techniqueId !== undefined
              ? slot(
                  '언제?',
                  <VStack gap={2}>
                    {noGuide ? (
                      <Text type="supporting">{tech?.ko ?? content.techniqueId}는 아직 신호 정보가 없어요</Text>
                    ) : null}
                    {chips(
                      <>
                        {triggers.map((t, i) =>
                          chip(`t${i}`, t.text, content.shape === 'full' && content.trigger?.text === t.text, () =>
                            setContent({ ...content, shape: 'full', trigger: t }),
                          ),
                        )}
                        {chip('none', noGuide ? '신호 없이 걸어 보기' : '신호 없이', content.shape === 'simple', () =>
                          setContent({ ...content, shape: 'simple', trigger: undefined }),
                        )}
                        {chip(
                          'mine',
                          noGuide ? '내 말로 신호 쓰기' : '내 말로',
                          content.shape === 'full' && content.trigger?.origin.kind === 'mine',
                          () =>
                            setMine({
                              target: 'trigger',
                              text: content.trigger?.origin.kind === 'mine' ? content.trigger.text : '',
                            }),
                        )}
                      </>,
                    )}
                  </VStack>,
                  <VStack gap={1}>
                    {content.trigger !== undefined ? (
                      <Text type="supporting">{originLine(content.trigger.origin)}</Text>
                    ) : null}
                    {triggers.length > 0 ? <Text type="supporting">신호는 오른쪽 잡기 기준이에요</Text> : null}
                  </VStack>,
                )
              : null}
          </>
        );
      }
      case 'chain': {
        const follows = followChoices(content.techniqueId);
        const chainFirst = [...new Set(['o-uchi-gari', 'tsurikomi-goshi', ...moveOrder])];
        return (
          <>
            {slot(
              '어떤 기술이 막힐 때?',
              techniqueChips(chainFirst, content.techniqueId, (id) => setContent(chainWith(id))),
              content.techniqueId !== undefined && follows.length === 0 ? (
                <Text type="supporting">연결 정보 없음</Text>
              ) : null,
            )}
            {content.techniqueId !== undefined
              ? slot(
                  '막히면 무엇으로?',
                  chips(
                    <>
                      {follows.map((f) =>
                        chip(
                          f.to,
                          byId(f.to)?.ko ?? f.to,
                          content.shape === 'full' && content.followTechniqueId === f.to,
                          () =>
                            setContent({ ...content, shape: 'full', followTechniqueId: f.to, followOrigin: f.origin }),
                          safetyToken(f.to),
                        ),
                      )}
                      {content.followOrigin?.kind === 'mine' && content.followTechniqueId !== undefined
                        ? chip(
                            'mine-follow',
                            byId(content.followTechniqueId)?.ko ?? content.followTechniqueId,
                            content.shape === 'full',
                            () => setContent({ ...content, shape: 'full' }),
                          )
                        : null}
                      {chip('ask', '사범님께 묻기', content.shape === 'ask', () =>
                        setContent({ ...content, shape: 'ask', followTechniqueId: undefined, followOrigin: undefined }),
                      )}
                      <Button
                        label="다른 기술"
                        variant="ghost"
                        size="lg"
                        onClick={() => setSearch({ target: 'follow', query: '' })}
                      />
                    </>,
                  ),
                  content.followOrigin !== undefined && content.shape === 'full' ? (
                    <Text type="supporting">{originLine(content.followOrigin)}</Text>
                  ) : null,
                )
              : null}
          </>
        );
      }
      case 'defend': {
        const core = CORE_TECHNIQUES.filter((t) => groupOf(t.category) === '메치기').map((t) => t.id);
        return (
          <>
            {slot(
              '어떤 기술이 올 때?',
              techniqueChips(core, content.techniqueId, (id) =>
                setContent({ ...content, techniqueId: id, techniqueOrigin: { kind: 'mine' } }),
              ),
              <Text type="supporting">넘어간 기록이 쌓이면 그 기술이 앞에 와요</Text>,
            )}
            {content.techniqueId !== undefined
              ? slot(
                  '그때 나는?',
                  chips(
                    <>
                      {chip('ask', '사범님께 묻기', content.shape === 'ask', () =>
                        setContent({ ...content, shape: 'ask', response: undefined }),
                      )}
                      {chip(
                        'mine',
                        '내 말로',
                        content.shape === 'full' && content.response?.origin.kind === 'mine',
                        () => setMine({ target: 'response', text: content.response?.text ?? '' }),
                      )}
                    </>,
                  ),
                  <Text type="supporting">막는 법은 가이드에 아직 없어요. 사범님 답을 들으면 내 말로 적어요</Text>,
                )
              : null}
          </>
        );
      }
    }
  })();

  const saveMine = () => {
    if (mine === null) return;
    const text = mine.text.trim();
    if (text === '') return;
    const part: PlanPart = { text, origin: { kind: 'mine' } };
    if (mine.target === 'grip') setContent({ ...content, shape: 'full', grip: part });
    if (mine.target === 'trigger') setContent({ ...content, shape: 'full', trigger: part });
    if (mine.target === 'response') setContent({ ...content, shape: 'full', response: part });
    if (mine.target === 'sentence') setEdited(text === assembled ? null : text);
    setMine(null);
  };

  const pickSearch = (id: string) => {
    if (search === null) return;
    if (search.target === 'follow') {
      setContent({ ...content, shape: 'full', followTechniqueId: id, followOrigin: { kind: 'mine' } });
    } else if (m === 'chain') {
      setContent({ ...chainWith(id) });
    } else if (m === 'defend') {
      setContent({ ...content, techniqueId: id, techniqueOrigin: { kind: 'mine' } });
    } else {
      setContent({ ...content, techniqueId: id, techniqueOrigin: { kind: 'mine' }, shape: 'full', trigger: undefined });
    }
    setSearch(null);
  };

  const results =
    search === null
      ? []
      : searchTechniques(search.query)
          .filter((t) => groupOf(t.category) === '메치기')
          .slice(0, 8);

  return (
    <FlowFrame
      onExit={onExit}
      status={`${MOMENT_LABEL[m]} · 2 / 2`}
      progress={{ value: 2, max: 2, label: '계획 만들기 진행' }}
      actions={
        <VStack gap={2}>
          <Button
            label="이 문장으로 갈게요"
            variant="primary"
            size="lg"
            width="100%"
            isDisabled={missing !== null}
            onClick={() => onSave(content, { origin, editedSentence: edited ?? undefined, questions })}
          />
          <Button
            label="문장 고치기"
            variant="secondary"
            size="lg"
            width="100%"
            isDisabled={missing !== null}
            onClick={() => setMine({ target: 'sentence', text: sentence })}
          />
        </VStack>
      }
    >
      <VStack gap={4}>
        <Card variant="muted" padding={4}>
          <VStack gap={1}>
            <HStack>
              <Token label="내 계획" size="sm" />
            </HStack>
            <Text type="display-3" textWrap="balance">
              {sentence}
            </Text>
            <Text type="supporting" hasTabularNumbers>
              {missing ?? (length <= ONE_BREATH ? `${length}자 · 한 호흡이에요` : '조금 길어요. 한 호흡에 말해 보세요')}
            </Text>
            {edited !== null ? <Text type="supporting">내 말로 고침</Text> : null}
          </VStack>
        </Card>

        {highIds.length > 0 ? (
          <Banner
            status="warning"
            title="받는 쪽 낙법이 먼저인 기술이에요"
            description="대련에서 써도 되는지 사범님께 먼저 물어볼게요"
            collapsible={false}
          />
        ) : null}

        {slots}

        {content.cue !== undefined ? <Text type="supporting">힘 줄 곳 · {content.cue.text}</Text> : null}

        {questions.length > 0 ? (
          <VStack gap={1}>
            <Text type="label">사범님께 물을 것에 담을게요</Text>
            {questions.map((q) => (
              <Text key={q.text} type="supporting">
                {q.text}
              </Text>
            ))}
          </VStack>
        ) : null}

        <HStack>
          <Button
            label="다른 순간 고르기"
            variant="ghost"
            size="lg"
            onClick={() => {
              setShowAll(false);
              setContentRaw(null);
            }}
          />
        </HStack>
      </VStack>

      <BottomSheet
        isOpen={mine !== null}
        onOpenChange={(open) => {
          if (!open) setMine(null);
        }}
        label="내 말로"
        height="hug"
        purpose="form"
      >
        {mine !== null ? (
          <VStack gap={3} padding={4}>
            <Heading level={2}>{mine.target === 'sentence' ? '문장 고치기' : '내 말로'}</Heading>
            <TextArea
              label={MINE_LABEL[mine.target]}
              value={mine.text}
              onChange={(text) => setMine({ ...mine, text })}
              rows={2}
              size="lg"
              description="한 호흡에 말할 수 있게 짧게요"
              hasAutoFocus
            />
            <Button
              label="이대로 갈게요"
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={mine.text.trim() === ''}
              onClick={saveMine}
            />
          </VStack>
        ) : null}
      </BottomSheet>

      <BottomSheet
        isOpen={search !== null}
        onOpenChange={(open) => {
          if (!open) setSearch(null);
        }}
        label="다른 기술"
        height="capped"
        purpose="form"
      >
        {search !== null ? (
          <VStack gap={3} padding={4}>
            <Heading level={2}>다른 기술</Heading>
            <TextInput
              label="기술 검색"
              placeholder="안다리 · 오우치 · ouchi"
              size="lg"
              hasClear
              width="100%"
              value={search.query}
              onChange={(query) => setSearch({ ...search, query })}
              hasAutoFocus
            />
            <List hasDividers>
              {results.map((t) => (
                <ListItem
                  key={t.id}
                  label={t.ko}
                  description={hasStandingGuide(t.id) ? '가이드 있음' : '가이드 없음'}
                  onClick={() => pickSearch(t.id)}
                />
              ))}
            </List>
          </VStack>
        ) : null}
      </BottomSheet>
    </FlowFrame>
  );
}

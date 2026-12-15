import { useMemo, useState, type ReactNode } from 'react';
import { useUnsavedInput } from '../lib/unsaved-input';
import { useScrollTopOn } from '../components/ScrollMemory';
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
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { MOMENTS, type AppState, type Moment, type PlanContent, type PlanOrigin, type PlanPart } from '../types';
import { byId, groupOf, searchTechniques } from '../data/techniques';
import type { PlanEntry } from '../lib/router';
import type { PlanQuestionDraft } from '../lib/questions';
import {
  GRIP_PRESETS,
  MOMENT_FORM,
  MOMENT_LABEL,
  ONE_BREATH,
  assembleSentence,
  defendPlan,
  defenseResponse,
  easierSuggestion,
  evaluatePlan,
  gripHead,
  hasReached,
  isAvoid,
  isMirrored,
  missingSlot,
  momentReasonText,
  nextSuggestion,
  planCaveats,
  recommendMoment,
  selectActivePlan,
  sentenceLength,
  suggestContext,
  techniqueName,
} from '../lib/plan';
import {
  defendTechniqueOrder,
  defenseTriggerParts,
  followChoices,
  hasStandingGuide,
  isHighDefenseSafety,
  isHighSafety,
  moveTechniqueOrder,
  questionsForPlan,
  responseDetail,
  responseParts,
  settlePlan,
  triggerParts,
} from '../lib/plan-materials';
import { originLine } from '../lib/origin-line';
import { createGlosser } from '../lib/term-gloss';
import DefenseNotes, { UnconfirmedToken } from './DefenseNotes';
import FlowFrame from './FlowFrame';
import { APP_TOKENS } from '../design-tokens';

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
  sentence: '목표 문장',
};

const settle = settlePlan;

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
      // 기술을 고르면 출처 있는 대응이 기본이 되고, 없는 기술은 「사범님께 묻기」로 남는다(설계 3-3)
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
    () => ({ ...suggestContext(state.plans, state.planChecks, state.sessions, today), triggersOf: triggerParts }),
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
  // 만드는 동안 고른 것·적은 말은 저장 전이다. 앱을 잠깐 내려도 새 버전으로 바꾸지 않는다(lib/unsaved-input.ts)
  useUnsavedInput(true);

  const setContent = (next: PlanContent) => {
    if (next.moment !== content?.moment) setShowAll(false);
    setContentRaw(settle(next));
    setEdited(null);
  };

  const recommended = recommendMoment(state.plans, state.planChecks, today);
  // 「앞 순간이 되면 더 잘 붙어요」는 아직 안 된 첫 순간의 바로 뒤 카드에만 한 번(셋 다 붙으면 잔소리가 된다)
  const firstUnreached = MOMENTS.findIndex((x) => !hasReached(state.plans, state.planChecks, x));

  // P1 → P2는 주소가 그대로라 여기서 맨 위로 올린다
  useScrollTopOn(content === null ? 'p1' : 'p2');

  // ── P1 ──
  if (content === null) {
    return (
      <FlowFrame onExit={onExit} status="1 / 2" progress={{ value: 1, max: 2, label: '목표 정하기 진행' }}>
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
          <Button label="아직 모르겠어요 · 얼어붙는 곳만 봐 두기" variant="ghost" size="lg" onClick={onObserve} />
        </VStack>
      </FlowFrame>
    );
  }

  // ── P2 ──
  const m = content.moment as Moment;
  const assembled = assembleSentence(content);
  const sentence = edited ?? assembled;
  // 용어 풀이(표시만): 이 화면에서 처음 나오는 곳에만. 미리보기 → 칩 → 힘 줄 곳 → 질문 순서로 부른다
  const gloss = createGlosser();
  const shownSentence = gloss(sentence);
  const length = sentenceLength(sentence);
  const missing = missingSlot(content);
  const questions = questionsForPlan(content);
  // 안전 등급은 내가 서는 쪽 것을 본다: 내가 거는 기술이면 거는 쪽 가이드, 상대가 거는 기술이면 방어 가이드(받는 쪽).
  // 업어치기처럼 둘이 다를 수 있다.
  const isHigh = (id: string | undefined) => (m === 'defend' ? isHighDefenseSafety(id) : isHighSafety(id));
  const isWarned = isHigh(content.techniqueId) || (m === 'chain' && isHigh(content.followTechniqueId));
  const caveats = planCaveats(content);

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
  const safetyToken = (id: string) =>
    isHigh(id) ? <Token label="안전 먼저" color="orange" size="sm" /> : undefined;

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

  /** 상대가 거는 기술 고르기. 내 말로 쓴 대응은 그대로 두고, 아니면 그 기술의 기본 대응으로 바꾼다 */
  const pickAttack = (id: string) => {
    const next = defendPlan(id, { kind: 'mine' });
    setContent(content.response?.origin.kind === 'mine' ? { ...next, shape: 'full', response: content.response } : next);
  };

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
                          chip(`t${i}`, gloss(t.text), content.shape === 'full' && content.trigger?.text === t.text, () =>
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
        // 기록순: 회고에서 나를 넘긴 기술이 앞에(설계 2-5), 그다음 입문 메치기
        const order = defendTechniqueOrder(state.plans, state.planChecks, today);
        const triggers = defenseTriggerParts(content.techniqueId);
        const detail = responseDetail(content.response);
        const triggerChip = (t: PlanPart) =>
          chip(`d${t.text}`, t.text, content.trigger?.text === t.text, () => setContent({ ...content, trigger: t }));
        const mirrored = triggers.filter(isMirrored);
        return (
          <>
            {slot(
              '어떤 기술이 올 때?',
              techniqueChips(order, content.techniqueId, pickAttack),
              <Text type="supporting">넘어간 기록이 쌓이면 그 기술이 앞에 와요</Text>,
            )}
            {content.techniqueId !== undefined
              ? slot(
                  '그때 나는?',
                  chips(
                    <>
                      {responseParts(content.techniqueId).map((part) =>
                        chip(
                          part.text,
                          part.text,
                          content.shape === 'full' && content.response?.text === part.text,
                          () => setContent({ ...content, shape: 'full', response: part }),
                          isAvoid(part) ? <Token label="하지 말 것" color="orange" size="sm" /> : undefined,
                        ),
                      )}
                      {chip('ask', '사범님께 묻기', content.shape === 'ask', () =>
                        setContent({ ...content, shape: 'ask', response: undefined, trigger: undefined }),
                      )}
                      {chip(
                        'mine',
                        '내 말로',
                        content.shape === 'full' && content.response?.origin.kind === 'mine',
                        () =>
                          setMine({
                            target: 'response',
                            text: content.response?.origin.kind === 'mine' ? content.response.text : '',
                          }),
                      )}
                    </>,
                  ),
                  <VStack gap={1}>
                    {detail !== null ? <Text type="supporting">{detail}</Text> : null}
                    {content.response !== undefined ? (
                      <Text type="supporting">{originLine(content.response.origin)}</Text>
                    ) : null}
                    {defenseResponse(content.techniqueId) === undefined ? (
                      <Text type="supporting">이 기술을 막는 법은 아직 확인된 자료가 없어요</Text>
                    ) : null}
                  </VStack>,
                )
              : null}
            {content.shape === 'full' && triggers.length > 0
              ? slot(
                  '언제 알아채요? (선택)',
                  <VStack gap={2}>
                    {chips(
                      <>
                        {chip('any', `${techniqueName(content.techniqueId)} 오면`, content.trigger === undefined, () =>
                          setContent({ ...content, trigger: undefined }),
                        )}
                        {triggers.filter((t) => !isMirrored(t)).map(triggerChip)}
                      </>,
                    )}
                    {mirrored.length > 0 ? (
                      <>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                          <UnconfirmedToken />
                          <Text type="supporting">거는 쪽 설명을 받는 쪽으로 뒤집어 읽은 신호예요</Text>
                        </HStack>
                        {chips(mirrored.map(triggerChip))}
                      </>
                    ) : null}
                  </VStack>,
                  <Text type="supporting">신호는 오른쪽 잡기 기준이에요</Text>,
                )
              : null}
            {content.techniqueId !== undefined ? (
              <DefenseNotes key={content.techniqueId} techniqueId={content.techniqueId} />
            ) : null}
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
      pickAttack(id);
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
      progress={{ value: 2, max: 2, label: '목표 정하기 진행' }}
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
        {/* 홈 계획 카드와 똑같은 꼴: 이 문장이 그대로 홈에 걸린다(스펙 11 2-4) */}
        <Card elevation="med" padding={5}>
          <VStack gap={3}>
            <HStack>
              <Token label="내 목표" size="sm" />
            </HStack>
            <VStack gap={1}>
              <Text type="display-3" textWrap="balance" style={{ fontSize: APP_TOKENS.homeTitleSize }}>
                {shownSentence}
              </Text>
              <Text type="supporting" hasTabularNumbers>
                {missing ?? (length <= ONE_BREATH ? '짧아서 외우기 좋아요' : '조금 길어요. 더 줄여 볼까요?')}
              </Text>
              {caveats.map((c) => (
                <Text key={c} type="supporting">
                  {c}
                </Text>
              ))}
              {edited !== null ? <Text type="supporting">내 말로 고침</Text> : null}
            </VStack>
          </VStack>
        </Card>

        {isWarned ? (
          <Banner
            status="warning"
            title="받는 쪽 낙법이 먼저인 기술이에요"
            description={
              m === 'defend'
                ? '대련에서 받아도 되는지 사범님께 먼저 물어볼게요'
                : '대련에서 써도 되는지 사범님께 먼저 물어볼게요'
            }
            collapsible={false}
          />
        ) : null}

        {slots}

        {content.cue !== undefined ? <Text type="supporting">힘 줄 곳 · {gloss(content.cue.text)}</Text> : null}

        {questions.length > 0 ? (
          <VStack gap={1}>
            <Text type="label">사범님께 물을 것에 담을게요</Text>
            {questions.map((q) => (
              <Text key={q.text} type="supporting">
                {gloss(q.text)}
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
              description="대련 중에 떠올릴 수 있게 짧게요"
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

import {
  MOMENTS,
  type GripPresetId,
  type Moment,
  type PartOrigin,
  type PlanCheck,
  type PlanContent,
  type PlanOrigin,
  type PlanPart,
  type PlanReach,
  type Session,
  type SparringPlan,
  type Technique,
} from '../types';
import { byId, groupOf } from '../data/techniques';
import { hasGuide } from '../data/guide-index';
import { DEFENSE_CUES } from '../data/defense-index';
import { dateOfInstant, diffDays, startOfWeek, type DateString } from './date';
import { withJosa } from './josa';

/**
 * 대련 한 장 계획의 순수 함수(6라운드, 설계 docs/design-round4-sparring-plan.md 2·7·8·10장).
 *
 * 이 파일은 가이드 원본(JSON, 약 117KB)을 import하지 않는다. 이번 주 화면과 Dock이 첫 화면 번들에서 쓰기 때문이다.
 * 가이드에서 오는 재료(신호·힘 줄 곳·질문)는 `plan-materials.ts`가 맡고, 계획 만들기 화면과 함께 지연 로딩된다.
 *
 * 「표준 설명은 지어내지 않는다」: 여기서 만드는 문장은 칸에 든 재료(가이드·내 기록·내 말·사범님 답)를 문법 틀에
 * 끼우는 것뿐이다. 틀의 말(「막히면」, 「오면」, 「한 판에 한 번 … 걸어 보기」)은 목표의 모양이지 기술 설명이 아니다.
 */

// ── 판정 숫자(설계 7-2). 4주 실사용 뒤 조정한다. 여기 한 곳만 고치면 된다. ──

/** 최근 「센 날」 몇 일을 보나 */
export const PLAN_WINDOW = 3;
/** 그중 성공한 날이 몇 일이면 다음 순간을 제안하나 */
export const NEXT_AFTER_TRIES = 2;
/** 가장 최근 센 날이 몇 일 연속 막힘이면 쉽게 하자고 제안하나 */
export const EASIER_AFTER_STUCK_STREAK = 2;
/** 가장 최근 기록이 몇 번 연속 「그 순간이 안 왔어요」면 앞 순간을 제안하나 */
export const NO_CHANCE_STREAK = 3;
/** 기록 사이가 이만큼 비면 그 앞 기록은 판정에 세지 않는다(쉬고 와서 못 한 것을 「계속 막힘」으로 읽지 않으려고, 설계 3-5) */
export const RETURN_GAP_DAYS = 14;
/** 한 호흡에 말할 수 있는 길이(공백·문장부호 뺀 글자 수, 설계 2-2) */
export const ONE_BREATH = 20;

// ── 문구 ──

export const MOMENT_LABEL: Record<Moment, string> = {
  grip: '잡기 싸움',
  move: '잡고 움직일 때',
  chain: '기술이 막혔을 때',
  defend: '상대가 공격해 올 때',
};

/** P1 카드의 문장 꼴(설계 12-2) */
export const MOMENT_FORM: Record<Moment, string> = {
  grip: '먼저 ○○를 잡는다',
  move: '상대가 ○○하면 ○○를 건다',
  chain: '○○가 막히면 ○○로 잇는다',
  defend: '○○가 오면 ○○한다',
};

/** 빈 칸 */
export const BLANK = '○○';
export const OBSERVE_SENTENCE = '어디서 얼어붙는지 봐 두기';
export const RETURN_SENTENCE = '낙법과 기본 연결만';
export const GRIP_SIMPLE_TEXT = '한 손이라도 먼저 잡기';

/** 잡을 곳 고정 어휘. 어느 쪽이 맞는지 말하지 않는 「목표」라 설명이 아니다(설계 1장). */
export const GRIP_PRESETS: ReadonlyArray<{ id: GripPresetId; chip: string; text: string }> = [
  { id: 'grip-sleeve', chip: '소매 먼저', text: '소매 먼저 잡기' },
  { id: 'grip-collar', chip: '깃 먼저', text: '깃 먼저 잡기' },
  { id: 'grip-both', chip: '두 손 다', text: '두 손 다 잡기' },
];

/**
 * 「막히면」 연결 허용 목록(설계 2-5, 14장 Q6). 가이드 `combinations[].how`에 「막으면」이 있는 3쌍뿐이다.
 * 가이드 원본과 어긋나면 `__tests__/plan-materials.test.ts`가 잡는다.
 */
export const BLOCK_CHAINS: ReadonlyArray<{ from: string; to: string; index: number; sourceIds: string[] }> = [
  { from: 'o-uchi-gari', to: 'o-soto-gari', index: 0, sourceIds: ['mext-cos-commentary', 'mext-tebiki-ch3'] },
  { from: 'o-uchi-gari', to: 'seoi-nage', index: 1, sourceIds: ['mext-cos-commentary', 'mext-tebiki-ch3'] },
  { from: 'tsurikomi-goshi', to: 'o-uchi-gari', index: 0, sourceIds: ['mext-cos-commentary'] },
];

export function chainsFrom(techniqueId: string | undefined): Array<{ to: string; origin: PartOrigin }> {
  return BLOCK_CHAINS.filter((c) => c.from === techniqueId).map((c) => ({
    to: c.to,
    origin: { kind: 'guide', techniqueId: c.from, field: 'combination', index: c.index, sourceIds: c.sourceIds },
  }));
}

// ── 이름과 문장 ──

/**
 * 문장용 기술 이름(설계 2-3). `aliases`에 있고, 정식 이름에서 「후리기」·「걸기」를 뗀 것과 같은 별칭만 쓴다.
 * 도장 호칭으로 이미 확인된 말이라 지어낸 줄임이 아니다. 밭다리후리기 → 밭다리, 허벅다리걸기 → 허벅다리.
 */
export function planName(tech: Pick<Technique, 'ko' | 'aliases'>): string {
  for (const suffix of ['후리기', '걸기']) {
    if (!tech.ko.endsWith(suffix)) continue;
    const short = tech.ko.slice(0, -suffix.length);
    if (short.length > 0 && tech.aliases.includes(short)) return short;
  }
  return tech.ko;
}

export function techniqueName(techniqueId: string | undefined): string {
  if (techniqueId === undefined) return BLANK;
  const tech = byId(techniqueId);
  return tech === undefined ? techniqueId : planName(tech);
}

/** 잡을 곳 단독형(「깃 먼저 잡기」)을 문장 머리 연결형(「깃 먼저 잡고」)으로. 「~기」로 끝나지 않으면 머리로 쓰지 않는다. */
export function gripHead(text: string): string | null {
  const trimmed = text.trim();
  return trimmed.endsWith('기') ? `${trimmed.slice(0, -1)}고` : null;
}

/** 설계 2-1 표의 조립. 빈 칸은 「○○」. */
export function assembleSentence(
  content: PlanContent,
  nameOf: (id: string | undefined) => string = techniqueName,
): string {
  if (content.kind === 'observe') return OBSERVE_SENTENCE;
  if (content.kind === 'return') return RETURN_SENTENCE;
  const tech = nameOf(content.techniqueId);
  switch (content.moment) {
    case 'grip':
      if (content.shape === 'simple') return content.grip?.text ?? GRIP_SIMPLE_TEXT;
      return content.grip?.text ?? `${BLANK} 먼저 잡기`;
    case 'move': {
      if (content.shape === 'simple') return `한 판에 한 번 ${tech} 걸어 보기`;
      const head = content.hasGripHead === true && content.grip !== undefined ? gripHead(content.grip.text) : null;
      return `${head !== null ? `${head}, ` : ''}${content.trigger?.text ?? BLANK} ${tech}`;
    }
    case 'chain':
      if (content.shape === 'ask') return `${tech} 막히면 뭘로 잇는지 사범님께 묻기`;
      return `${tech} 막히면 ${withJosa(nameOf(content.followTechniqueId), '로')}`;
    case 'defend':
      if (content.shape === 'ask') return `${tech} 오는 장면, 사범님께 묻기`;
      if (content.trigger !== undefined) return `${content.trigger.text}, ${content.response?.text ?? BLANK}`;
      return `${tech} 오면 ${content.response?.text ?? BLANK}`;
    default:
      return BLANK;
  }
}

/** 확정하기 전에 채워야 하는 칸. 비어 있으면 확정 버튼을 막고 그 까닭을 한 줄로 보인다. */
export function missingSlot(content: PlanContent): string | null {
  if (content.kind !== 'moment') return null;
  switch (content.moment) {
    case 'grip':
      return content.shape !== 'simple' && content.grip === undefined ? '어디를 먼저 잡을지 골라 주세요' : null;
    case 'move':
      if (content.techniqueId === undefined) return '어떤 기술을 걸지 골라 주세요';
      return content.shape === 'full' && content.trigger === undefined ? '언제 걸지 골라 주세요' : null;
    case 'chain':
      if (content.techniqueId === undefined) return '어떤 기술이 막히는지 골라 주세요';
      return content.shape === 'full' && content.followTechniqueId === undefined
        ? '막히면 무엇으로 이을지 골라 주세요'
        : null;
    case 'defend':
      if (content.techniqueId === undefined) return '어떤 기술이 올 때인지 골라 주세요';
      return content.shape === 'full' && content.response === undefined ? '그때 어떻게 할지 골라 주세요' : null;
    default:
      return '순간을 골라 주세요';
  }
}

/** 상대가 이 기술을 걸어올 때의 기본 대응(방어 가이드의 `defenseCue`). 없으면 사범님께 묻는다 */
export function defenseResponse(techniqueId: string | undefined): PlanPart | undefined {
  return techniqueId === undefined ? undefined : DEFENSE_CUES[techniqueId];
}

/** 거는 쪽 설명을 뒤집어 읽은 신호인가 */
export function isMirrored(part: PlanPart | undefined): boolean {
  return part?.origin.kind === 'defense' && part.origin.isMirrored === true;
}

/** 하라는 동작이 아니라 하지 말 것인가 */
export function isAvoid(part: PlanPart | undefined): boolean {
  return part?.origin.kind === 'defense' && part.origin.isAvoid === true;
}

/** 공격받을 때 계획 문장 밑에 늘 함께 보일 말. 문장만 보면 하라는 동작이나 확인된 신호로 읽힐 수 있어서다 */
export function planCaveats(content: PlanContent): string[] {
  if (content.moment !== 'defend' || content.shape !== 'full') return [];
  return [
    ...(isAvoid(content.response) ? [`「${content.response?.text ?? ''}」는 막는 동작이 아니라 하지 말 것이에요`] : []),
    ...(isMirrored(content.trigger) ? ['신호는 사범님 확인 전이에요'] : []),
  ];
}

/** 공백·문장부호를 뺀 글자 수(설계 2-2) */
export function sentenceLength(text: string): number {
  return text.replace(/[\s\p{P}\p{S}]/gu, '').length;
}

// ── 회고 칩(설계 6-2). 값은 순간과 상관없이 같고 라벨만 다르다. U4(빠른 기록·회고)가 쓴다. ──

export type ReachOutcome = 'success' | 'stuck' | 'uncounted';

export function reachOutcome(reach: PlanReach | null): ReachOutcome {
  switch (reach) {
    case 'tried':
    case 'tried-blocked': // 「걸었는데 막혔어요」도 성공이다: 기준이 「걸어 보기」이고 막혀 본 경험이 다음 순간의 재료다
    case 'asked':
      return 'success';
    case 'froze':
    case 'missed':
    case 'blank':
    case 'forgot':
      return 'stuck';
    default:
      return 'uncounted';
  }
}

type ReachColumn = Moment | 'ask';

const REACH_LABELS: Record<ReachColumn, Partial<Record<PlanReach, string>>> = {
  grip: {
    tried: '먼저 잡으려고 해 봤어요',
    'tried-blocked': '잡았는데 금방 끊겼어요',
    missed: '상대가 먼저 잡았어요',
    blank: '잡기에서 얼어붙었어요',
    forgot: '목표를 잊었어요',
  },
  move: {
    tried: '한 번 걸어 봤어요',
    'tried-blocked': '걸었는데 막혔어요',
    froze: '신호는 봤는데 못 들어갔어요',
    missed: '신호가 안 보였어요',
    forgot: '목표를 잊었어요',
    'no-chance': '그 순간이 안 왔어요',
  },
  chain: {
    tried: '막혀서 이어 봤어요',
    'tried-blocked': '이었는데 또 막혔어요',
    froze: '막혔는데 못 이었어요',
    forgot: '목표를 잊었어요',
    'no-chance': '첫 기술을 못 걸었어요',
  },
  defend: {
    tried: '목표대로 해 봤어요',
    'tried-blocked': '해 봤는데 넘어갔어요',
    froze: '알아챘는데 몸이 안 움직였어요',
    missed: '오는 걸 못 알아챘어요',
    forgot: '목표를 잊었어요',
    'no-chance': '그 기술이 안 왔어요',
  },
  ask: { asked: '물어봤어요', 'not-asked': '못 물어봤어요' },
};

const REACH_ORDER: PlanReach[] = [
  'tried',
  'tried-blocked',
  'asked',
  'froze',
  'missed',
  'blank',
  'forgot',
  'not-asked',
  'no-chance',
];

/** 「어디까지 갔어요?」 칩. 잘 된 것부터. simple 꼴은 신호가 없으니 「신호가 안 보였어요」를 뺀다. */
export function reachChoices(plan: PlanContent): Array<{ reach: PlanReach; label: string }> {
  if (plan.kind !== 'moment' || plan.moment === undefined) return [];
  const column: ReachColumn = plan.shape === 'ask' ? 'ask' : plan.moment;
  const labels = REACH_LABELS[column];
  return REACH_ORDER.flatMap((reach) => {
    const label = labels[reach];
    if (label === undefined) return [];
    if (plan.moment === 'move' && plan.shape === 'simple' && reach === 'missed') return [];
    return [{ reach, label }];
  });
}

export function reachLabel(plan: PlanContent, reach: PlanReach): string | undefined {
  return reachChoices(plan).find((c) => c.reach === reach)?.label;
}

// ── 사다리 ──

export function momentIndex(moment: Moment): number {
  return MOMENTS.indexOf(moment);
}

export function nextMoment(moment: Moment): Moment | null {
  return MOMENTS[momentIndex(moment) + 1] ?? null;
}

export function previousMoment(moment: Moment): Moment | null {
  return MOMENTS[momentIndex(moment) - 1] ?? null;
}

/** 「2 / 4」. 진행 막대·별·체크는 쓰지 않는다(성적표가 되지 않게, 설계 4-1). */
export function ladderPosition(plan: PlanContent): { step: number; total: number } | null {
  if (plan.kind !== 'moment' || plan.moment === undefined) return null;
  return { step: momentIndex(plan.moment) + 1, total: MOMENTS.length };
}

// ── 판정(설계 7장) ──

/**
 * 판정에 쓰는 이 계획의 기록. 창(`windowStart`) 안, 오늘까지, 하루에 하나(나중에 고친 것이 이긴다), 날짜순.
 * 기록 사이나 마지막 기록과 오늘 사이가 `RETURN_GAP_DAYS` 넘게 비면 그 앞 기록은 버린다(공백 전 기록은 세지 않는다).
 */
export function checksInWindow(plan: SparringPlan, checks: PlanCheck[], today: DateString): PlanCheck[] {
  const byDate = new Map<string, PlanCheck>();
  checks
    .filter((c) => c.planId === plan.id && c.date >= plan.windowStart && c.date <= today)
    .forEach((c) => byDate.set(c.date, c));
  const sorted = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const last = sorted[sorted.length - 1];
  if (last === undefined || diffDays(last.date, today) >= RETURN_GAP_DAYS) return [];
  let start = 0;
  sorted.forEach((c, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && diffDays(prev.date, c.date) >= RETURN_GAP_DAYS) start = i;
  });
  return sorted.slice(start);
}

export type StuckReason = 'froze' | 'missed' | 'blank' | 'forgot' | 'no-chance';

export type MomentReason =
  | { kind: 'blank'; date: DateString }
  | { kind: 'scenes'; count: number; total: number }
  | { kind: 'active' }
  | { kind: 'default' };

export type PlanVerdict =
  | { kind: 'pick'; moment: Moment; reason: MomentReason }
  | { kind: 'fill' }
  | { kind: 'next'; successes: number }
  | { kind: 'easier'; reason: StuckReason }
  | { kind: 'keep'; counted: number }
  | { kind: 'too-early'; counted: number };

/** 설계 7-2. 위에서부터 먼저 맞는 것. */
export function evaluatePlan(plan: SparringPlan, checks: PlanCheck[], today: DateString): PlanVerdict {
  const inWindow = checksInWindow(plan, checks, today);
  if (plan.kind === 'observe') {
    if (inWindow.length > 0) {
      const { moment, reason } = suggestMoment(inWindow);
      return { kind: 'pick', moment, reason };
    }
    return { kind: 'too-early', counted: 0 };
  }
  const counted = inWindow.filter((c) => reachOutcome(c.reach) !== 'uncounted');
  if (plan.kind === 'return') return { kind: 'keep', counted: counted.length };

  const latest = counted[counted.length - 1];
  if (plan.shape === 'ask' && latest?.reach === 'asked') return { kind: 'fill' };

  const recent = counted.slice(-PLAN_WINDOW);
  const successes = recent.filter((c) => reachOutcome(c.reach) === 'success').length;
  if (successes >= NEXT_AFTER_TRIES) return { kind: 'next', successes };

  const streak = counted.slice(-EASIER_AFTER_STUCK_STREAK);
  if (streak.length === EASIER_AFTER_STUCK_STREAK && streak.every((c) => reachOutcome(c.reach) === 'stuck')) {
    return { kind: 'easier', reason: dominantReason(streak) };
  }

  const tail = inWindow.slice(-NO_CHANCE_STREAK);
  if (tail.length === NO_CHANCE_STREAK && tail.every((c) => c.reach === 'no-chance')) {
    return { kind: 'easier', reason: 'no-chance' };
  }

  if (counted.length < 2) return { kind: 'too-early', counted: counted.length };
  return { kind: 'keep', counted: counted.length };
}

/** 막힌 날들의 이유 중 많은 쪽. 같으면 최근 것. */
function dominantReason(stuck: PlanCheck[]): StuckReason {
  const count = new Map<StuckReason, number>();
  stuck.forEach((c) => count.set(c.reach as StuckReason, (count.get(c.reach as StuckReason) ?? 0) + 1));
  let best: StuckReason = stuck[stuck.length - 1]?.reach as StuckReason;
  for (let i = stuck.length - 1; i >= 0; i -= 1) {
    const r = stuck[i]?.reach as StuckReason;
    if ((count.get(r) ?? 0) > (count.get(best) ?? 0)) best = r;
  }
  return best;
}

/** 제안을 띄울지. 「한 번 더」로 넘긴 뒤에는 그보다 늦은 날의 기록이 생길 때까지 숨긴다(설계 7-3). */
export function isSuggestionVisible(plan: SparringPlan, verdict: PlanVerdict, checks: PlanCheck[]): boolean {
  if (verdict.kind === 'keep' || verdict.kind === 'too-early') return false;
  const dismissed = plan.suggestionDismissedAt;
  if (dismissed === undefined) return true;
  return checks.some((c) => c.planId === plan.id && c.date > dismissed);
}

/**
 * 하얘진 순간 → 추천 순간(설계 3-1·5-2). 하얘진 순간 중 사다리에서 가장 앞의 것.
 * 없으면 넘어간 장면 꼬리표(U4의 A/B 칩, `sceneMoments`) 중 가장 많은 것, 그것도 없으면 잡기 싸움.
 */
export function suggestMoment(
  checks: PlanCheck[],
  sceneMoments: Moment[] = [],
): { moment: Moment; reason: MomentReason } {
  const withBlank = [...checks].sort((a, b) => (a.date < b.date ? 1 : -1)).filter((c) => c.blankMoments.length > 0);
  if (withBlank.length > 0) {
    const all = new Set(withBlank.flatMap((c) => c.blankMoments));
    const moment = MOMENTS.find((m) => all.has(m)) as Moment;
    const date = withBlank.find((c) => c.blankMoments.includes(moment))?.date as DateString;
    return { moment, reason: { kind: 'blank', date } };
  }
  if (sceneMoments.length > 0) {
    const counts = MOMENTS.map((m) => sceneMoments.filter((s) => s === m).length);
    const max = Math.max(...counts);
    const moment = MOMENTS[counts.indexOf(max)] as Moment;
    return { moment, reason: { kind: 'scenes', count: max, total: sceneMoments.length } };
  }
  return { moment: 'grip', reason: { kind: 'default' } };
}

/** 계획 만들기 P1의 추천(설계 5-2): 최근 4주 하얘진 순간 → 활성 계획의 순간 → 잡기 싸움 */
export function recommendMoment(
  plans: SparringPlan[],
  checks: PlanCheck[],
  today: DateString,
): { moment: Moment; reason: MomentReason } {
  const recent = checks.filter((c) => c.date <= today && diffDays(c.date, today) <= 28);
  const fromChecks = suggestMoment(recent);
  if (fromChecks.reason.kind !== 'default') return fromChecks;
  const active = selectActivePlan(plans);
  if (active?.kind === 'moment' && active.moment !== undefined)
    return { moment: active.moment, reason: { kind: 'active' } };
  return fromChecks;
}

export function momentReasonText(reason: MomentReason): string | null {
  switch (reason.kind) {
    case 'blank':
      return '지난 대련에서 여기서 얼어붙었어요';
    case 'scenes':
      return `넘어간 장면 ${reason.count === reason.total ? `${reason.total}개 모두` : `${reason.total}개 중 ${reason.count}개가`} 여기였어요`;
    case 'active':
      return '지금 목표의 순간이에요';
    case 'default':
      return null;
  }
}

/** 이 순간의 계획을 한 번이라도 해낸(성공 기록이 있는) 적이 있나. 뒤 순간 카드의 「앞 순간이 되면 더 잘 붙어요」에 쓴다. */
export function hasReached(plans: SparringPlan[], checks: PlanCheck[], moment: Moment): boolean {
  const ids = new Set(plans.filter((p) => p.kind === 'moment' && p.moment === moment).map((p) => p.id));
  return checks.some((c) => ids.has(c.planId) && reachOutcome(c.reach) === 'success');
}

/** 해낸 잡기 계획 중 가장 최근 것의 잡을 곳. 뒤 순간 문장의 머리(「깃 먼저 잡고,」)가 된다(설계 2-1). */
export function lastReachedGrip(plans: SparringPlan[], checks: PlanCheck[]): PlanPart | undefined {
  const reached = plans
    .filter((p) => p.kind === 'moment' && p.moment === 'grip' && p.shape !== 'simple' && p.grip !== undefined)
    .filter((p) => checks.some((c) => c.planId === p.id && reachOutcome(c.reach) === 'success'))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return reached[0]?.grip;
}

/** 최근 걸어 본(태그한) 서서 하는 기술 중 가이드 있는 것, 최근 순(`SuggestContext.recentTried`) */
export function recentTriedTechniques(sessions: Session[], today: DateString): string[] {
  return [...sessions]
    .filter((s) => s.date <= today)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .flatMap((s) => s.techniqueIds)
    .filter((id, i, all) => {
      const tech = byId(id);
      return all.indexOf(id) === i && tech !== undefined && hasGuide(id) && groupOf(tech.category) === '메치기';
    });
}

/** 판정·제안에 쓰는 맥락을 상태에서 모은다 */
export function suggestContext(
  plans: SparringPlan[],
  checks: PlanCheck[],
  sessions: Session[],
  today: DateString,
): SuggestContext {
  return {
    lastGrip: lastReachedGrip(plans, checks),
    recentTried: recentTriedTechniques(sessions, today),
    topThrownBy: thrownByOrder(plans, checks, today)[0],
    usedTechniqueIds: [...new Set(plans.flatMap((p) => (p.techniqueId !== undefined ? [p.techniqueId] : [])))],
  };
}

/** 「나를 넘긴 기술」로 세는 공격받을 때 회고: 해 봤는데 넘어갔어요 · 몸이 안 움직였어요 · 오는 걸 못 알아챘어요 */
const THROWN_REACHES: ReadonlySet<PlanReach> = new Set<PlanReach>(['tried-blocked', 'froze', 'missed']);
/** 「최근 8주」(설계 2-5 오는 기술) */
export const THROWN_WINDOW_DAYS = 56;

/**
 * 막기 칸 「어떤 기술이 올 때?」의 기록순(설계 2-5): 최근 8주 공격받을 때 회고에서 넘어간 기술, 많은 순(같으면 최근).
 * 지금 앱에서 「넘어간 기록」은 이 회고뿐이다(넘어간 장면 R2는 1단계). 기록이 없으면 빈 배열.
 */
export function thrownByOrder(plans: SparringPlan[], checks: PlanCheck[], today: DateString): string[] {
  const techniqueOf = new Map(
    plans.filter((p) => p.moment === 'defend' && p.techniqueId !== undefined).map((p) => [p.id, p.techniqueId as string]),
  );
  const score = new Map<string, { n: number; last: string }>();
  checks
    .filter((c) => c.date <= today && diffDays(c.date, today) <= THROWN_WINDOW_DAYS)
    .forEach((c) => {
      const id = techniqueOf.get(c.planId);
      if (id === undefined || c.reach === null || !THROWN_REACHES.has(c.reach)) return;
      const prev = score.get(id);
      score.set(id, { n: (prev?.n ?? 0) + 1, last: prev === undefined || c.date > prev.last ? c.date : prev.last });
    });
  return [...score.entries()].sort(([, a], [, b]) => b.n - a.n || (a.last < b.last ? 1 : -1)).map(([id]) => id);
}

// ── 제안 후보(설계 7-4). 미리 조립한 초안을 계획 만들기 P2에 넘긴다. ──

export interface SuggestContext {
  /** 해낸 잡기 계획의 잡을 곳(`lastReachedGrip`) */
  lastGrip?: PlanPart;
  /** 최근 걸어 본(태그한) 기술 중 가이드 있는 것, 최근 순 */
  recentTried: string[];
  /** 최근 8주 나를 가장 많이 넘긴 기술(`thrownByOrder`의 첫째). 기록이 없으면 없다 */
  topThrownBy?: string;
  /** 지금까지 계획에 쓴 기술 */
  usedTechniqueIds: string[];
  /**
   * 그 기술의 가이드 신호 전부(`plan-materials.triggerParts`). 가이드 원본을 쓰므로 지연 로딩되는 화면만 넘긴다.
   * 없으면 「같은 기술의 다른 신호」 후보를 건너뛰고 바로 「신호 없이」로 간다.
   */
  triggersOf?: (techniqueId: string) => PlanPart[];
}

export interface PlanSuggestion {
  origin: Extract<PlanOrigin, 'next' | 'easier'>;
  content: PlanContent;
}

function gripPlan(lastGrip: PlanPart | undefined): PlanContent {
  return lastGrip !== undefined
    ? { kind: 'moment', moment: 'grip', shape: 'full', grip: lastGrip }
    : {
        kind: 'moment',
        moment: 'grip',
        shape: 'simple',
        grip: { text: GRIP_SIMPLE_TEXT, origin: { kind: 'preset', presetId: 'grip-simple' } },
      };
}

function movePlan(techniqueId: string | undefined, ctx: SuggestContext, plan?: PlanContent): PlanContent {
  return {
    kind: 'moment',
    moment: 'move',
    shape: 'full',
    techniqueId,
    techniqueOrigin: plan?.techniqueOrigin,
    grip: ctx.lastGrip,
    hasGripHead: ctx.lastGrip !== undefined,
  };
}

function chainPlan(techniqueId: string | undefined, origin?: PartOrigin): PlanContent {
  const follow = chainsFrom(techniqueId)[0];
  return follow !== undefined
    ? {
        kind: 'moment',
        moment: 'chain',
        shape: 'full',
        techniqueId,
        techniqueOrigin: origin,
        followTechniqueId: follow.to,
        followOrigin: follow.origin,
      }
    : { kind: 'moment', moment: 'chain', shape: 'ask', techniqueId, techniqueOrigin: origin };
}

/** 공격받을 때. 출처 있는 대응이 있으면 그것이, 없으면 「사범님께 묻기」가 기본이다(설계 3-3). 신호는 미리 고르지 않는다 */
export function defendPlan(
  techniqueId: string | undefined,
  techniqueOrigin: PartOrigin | undefined = techniqueId !== undefined ? { kind: 'record', sessionIds: [] } : undefined,
): PlanContent {
  const response = defenseResponse(techniqueId);
  return {
    kind: 'moment',
    moment: 'defend',
    shape: response !== undefined ? 'full' : 'ask',
    techniqueId,
    techniqueOrigin,
    ...(response !== undefined ? { response } : {}),
  };
}

/** 한 칸 앞으로(설계 7-4 next) */
export function nextSuggestion(plan: PlanContent, ctx: SuggestContext): PlanSuggestion | null {
  if (plan.kind === 'observe') return null;
  switch (plan.moment) {
    case 'grip':
      return {
        origin: 'next',
        content: {
          ...movePlan(ctx.recentTried[0], ctx),
          grip: plan.shape === 'full' ? plan.grip : ctx.lastGrip,
          hasGripHead: plan.shape === 'full' && plan.grip !== undefined && gripHead(plan.grip.text) !== null,
        },
      };
    case 'move':
      return { origin: 'next', content: chainPlan(plan.techniqueId, plan.techniqueOrigin) };
    case 'chain':
      return { origin: 'next', content: defendPlan(ctx.topThrownBy) };
    case 'defend': {
      // 「한 바퀴 돌았어요」: 아직 계획에 안 쓴 기술로 다시 잡고 움직일 때
      const fresh = ctx.recentTried.find((id) => !ctx.usedTechniqueIds.includes(id));
      return { origin: 'next', content: movePlan(fresh, ctx) };
    }
    default:
      return null;
  }
}

/** 한 칸 쉽게(설계 7-4 easier). 칸을 빼거나 사다리를 한 칸 내리는 것뿐이다. 새 기술 설명을 만들지 않는다. */
export function easierSuggestion(
  plan: PlanContent,
  reason: StuckReason | null,
  ctx: SuggestContext,
): PlanSuggestion | null {
  const to = (content: PlanContent): PlanSuggestion => ({ origin: 'easier', content });
  if (plan.kind !== 'moment') return null;
  switch (plan.moment) {
    case 'grip':
      if (plan.shape === 'simple') return null;
      // 잊었으면 문장은 그대로 두고 심상 카드를 하루 더 앞당긴다(U5). 나머지는 목표를 줄인다.
      if (reason === 'forgot') return to({ ...plan });
      return to(gripPlan(undefined));
    case 'move': {
      if (plan.shape === 'simple' || reason === 'no-chance') return to(gripPlan(ctx.lastGrip));
      if (reason === 'forgot' && plan.hasGripHead === true) return to({ ...plan, hasGripHead: false });
      // 신호를 못 봤거나 하얘졌으면 같은 기술의 다른 신호부터(있으면). 가이드에 둘째 신호가 있는 기술만 해당한다.
      if ((reason === 'missed' || reason === 'blank') && plan.techniqueId !== undefined) {
        const other = otherTrigger(plan, ctx);
        if (other !== undefined) return to({ ...plan, trigger: other });
      }
      return to({ ...plan, shape: 'simple', trigger: undefined, hasGripHead: false });
    }
    case 'chain':
      return to({ ...movePlan(plan.techniqueId, { ...ctx, lastGrip: undefined }, plan) });
    case 'defend':
      if (reason === 'no-chance') return to(defendPlan(undefined));
      if (plan.shape === 'full') return to({ ...plan, shape: 'ask', response: undefined, trigger: undefined });
      return to(chainPlan(undefined));
    default:
      return null;
  }
}

/** 지금 신호와 다른 가이드 신호 하나(설계 7-4 「같은 기술의 다른 신호」). 내가 쓴 신호면 가이드 첫 신호가 「다른 신호」다. */
function otherTrigger(plan: PlanContent, ctx: SuggestContext): PlanPart | undefined {
  if (plan.techniqueId === undefined || ctx.triggersOf === undefined) return undefined;
  return ctx.triggersOf(plan.techniqueId).find((t) => t.text !== plan.trigger?.text);
}

/** 판정에 맞는 후보 하나 */
export function suggestFrom(plan: SparringPlan, verdict: PlanVerdict, ctx: SuggestContext): PlanSuggestion | null {
  if (verdict.kind === 'next') return nextSuggestion(plan, ctx);
  if (verdict.kind === 'easier') return easierSuggestion(plan, verdict.reason, ctx);
  if (verdict.kind === 'pick')
    return { origin: 'next', content: { kind: 'moment', moment: verdict.moment, shape: 'full' } };
  return null;
}

/** 판정 문구(설계 12-3). keep·too-early는 Banner가 없다. */
export function verdictCopy(
  plan: PlanContent,
  verdict: PlanVerdict,
): { title: string; description: string; action: string } | null {
  switch (verdict.kind) {
    case 'next':
      if (plan.moment === 'defend')
        return { title: '한 바퀴 돌았어요', description: '다른 기술로 다시 시작해 볼까요?', action: '다음 순간으로' };
      return {
        title: plan.moment === 'move' || plan.moment === 'chain' ? '두 번 걸어 봤어요' : '두 번 해 봤어요',
        description: '다음 순간으로 가 볼까요?',
        action: '다음 순간으로',
      };
    case 'easier': {
      const copy: Record<StuckReason, [string, string]> = {
        froze: ['두 번 연속 못 들어갔어요', '신호를 빼고 걸어 보기만 해 볼까요?'],
        missed: ['두 번 연속 신호를 못 봤어요', '더 쉬운 꼴로 바꿔 볼까요?'],
        forgot: ['두 번 연속 목표가 생각 안 났어요', '문장을 더 짧게 해 볼까요?'],
        blank: ['두 번 연속 얼어붙었어요', '한 손이라도 먼저 잡기로 줄여 볼까요?'],
        'no-chance': ['그 순간이 잘 안 와요', '앞 순간으로 돌아가 볼까요?'],
      };
      const [title, description] = copy[verdict.reason];
      return { title, description, action: '한 단계 쉽게' };
    }
    case 'fill':
      return { title: '사범님께 물어봤어요', description: '들은 답으로 목표를 채울까요?', action: '답으로 채우기' };
    case 'pick':
      return {
        title: '어디서 얼어붙는지 봤어요',
        description: '그 순간부터 잡아 볼까요?',
        action: `${MOMENT_LABEL[verdict.moment]}부터`,
      };
    default:
      return null;
  }
}

// ── 계획 목록 다루기 ──

/** 활성 계획은 늘 0개 또는 1개다. 이 함수로만 읽는다. */
export function selectActivePlan(plans: SparringPlan[]): SparringPlan | undefined {
  for (let i = plans.length - 1; i >= 0; i -= 1) {
    if (plans[i]?.status === 'active') return plans[i];
  }
  return undefined;
}

export function createObservePlan(id: string, now: string, origin: PlanOrigin = 'first'): SparringPlan {
  return {
    id,
    kind: 'observe',
    sentence: OBSERVE_SENTENCE,
    isEdited: false,
    createdAt: now,
    origin,
    status: 'active',
    windowStart: dateOfInstant(now),
    questionIds: [],
  };
}

export interface CommitOptions {
  id: string;
  /** ISO 시각 */
  now: string;
  origin: PlanOrigin;
  /** 사용자가 고친 문장. 없으면 조립한다 */
  editedSentence?: string;
}

/**
 * 계획 확정(설계 5-5 1·2). 앞 활성 계획을 끝내고(앞으로 넘어가면 graduated, 쉽게·다시면 replaced) 새 계획을 활성으로.
 * 판정 조건을 채우지 않아도 넘길 수 있다. 앱은 제안만 하고 막지 않는다(설계 4-3).
 */
export function commitPlan(
  plans: SparringPlan[],
  content: PlanContent,
  options: CommitOptions,
): { plans: SparringPlan[]; plan: SparringPlan } {
  const today = dateOfInstant(options.now);
  const previous = selectActivePlan(plans);
  const assembled = assembleSentence(content);
  const edited = options.editedSentence?.trim();
  const isEdited = edited !== undefined && edited !== '' && edited !== assembled;
  const plan: SparringPlan = {
    ...content,
    id: options.id,
    sentence: isEdited ? edited : assembled,
    isEdited,
    createdAt: options.now,
    origin: options.origin,
    previousPlanId: previous?.id,
    status: 'active',
    windowStart: today,
    questionIds: [],
  };
  const endAs = options.origin === 'next' ? 'graduated' : 'replaced';
  return {
    plans: [
      ...plans.map((p) => (p.status === 'active' ? ({ ...p, status: endAs, endedAt: today } as SparringPlan) : p)),
      plan,
    ],
    plan,
  };
}

/** 「한 번 더」(설계 7-3) */
export function dismissSuggestion(plans: SparringPlan[], planId: string, today: DateString): SparringPlan[] {
  return plans.map((p) => (p.id === planId ? { ...p, suggestionDismissedAt: today } : p));
}

/** 「문장만 고치기」. 칸의 출처는 그대로 두어 판정·질문 연결에 쓴다(설계 5-3). */
export function editSentence(plans: SparringPlan[], planId: string, sentence: string): SparringPlan[] {
  const text = sentence.trim();
  if (text === '') return plans;
  return plans.map((p) => (p.id === planId ? { ...p, sentence: text, isEdited: text !== assembleSentence(p) } : p));
}

/** 「이번 주는 계획 없이」: 활성 계획을 replaced로 끝내고 이번 주를 적어 둔다(설계 4-3). */
export function setPlanOffThisWeek(
  plans: SparringPlan[],
  planOffWeeks: string[],
  today: DateString,
): { plans: SparringPlan[]; planOffWeeks: string[] } {
  const week = startOfWeek(today);
  return {
    plans: plans.map((p) => (p.status === 'active' ? { ...p, status: 'replaced', endedAt: today } : p)),
    planOffWeeks: planOffWeeks.includes(week) ? planOffWeeks : [...planOffWeeks, week],
  };
}

export function isPlanOffWeek(planOffWeeks: string[], today: DateString): boolean {
  return planOffWeeks.includes(startOfWeek(today));
}

/** 쉬고 돌아와 이 계획을 다시 쓸 때 판정 창을 오늘로 옮긴다(설계 3-5, U6). */
export function resumeAfterBreak(plans: SparringPlan[], planId: string, today: DateString): SparringPlan[] {
  return plans.map((p) => (p.id === planId ? { ...p, status: 'active', windowStart: today, endedAt: undefined } : p));
}

// ── 루프(설계 8장) ──

/**
 * 그 수련의 계획. 그날 활성이던 계획(`createdAt` 날짜 ≤ 수련일, 끝나지 않았거나 끝난 날 ≥ 수련일).
 * 같은 날 만든 계획은 빠른 기록을 열기 전(`openedAt`)에 만들었을 때만 그 수련의 계획이다. 여럿이면 가장 늦게 만든 것.
 */
export function planForSession(
  sessionDate: DateString,
  plans: SparringPlan[],
  openedAt?: string,
): SparringPlan | undefined {
  const candidates = plans.filter((p) => {
    const created = dateOfInstant(p.createdAt);
    if (created > sessionDate) return false;
    if (created === sessionDate && openedAt !== undefined && p.createdAt > openedAt) return false;
    if (p.endedAt !== undefined && p.endedAt < sessionDate) return false;
    return true;
  });
  return candidates.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
}

/**
 * 「루프가 닫힌 수련」: 그날 활성 계획이 있었고(관찰·복귀 포함) 그 수련에 계획 회고가 있다.
 * 탈의실 칩 하나만 골라도 닫힌다(사용자 확정 5). 관찰 계획은 순간 칩이 빈 배열이어도 센다.
 */
export function isLoopClosed(session: Session, plans: SparringPlan[], checks: PlanCheck[], openedAt?: string): boolean {
  const plan = planForSession(session.date, plans, openedAt);
  if (plan === undefined) return false;
  const check = checks.find((c) => c.sessionId === session.id && c.planId === plan.id);
  if (check === undefined) return false;
  return plan.kind !== 'moment' || check.reach !== null;
}

/** 가장 최근 회고 한 줄(설계 4-1). 횟수·비율 없이 과거형 라벨만. */
export function lastCheckLine(plan: SparringPlan, checks: PlanCheck[]): string | null {
  const latest = checks
    .filter((c) => c.planId === plan.id && c.reach !== null)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (latest?.reach == null) return null;
  const label = reachLabel(plan, latest.reach);
  return label === undefined ? null : `지난 대련에서 ${label}`;
}

// ── 회고 연결(U4, 설계 6장·3-2). 빠른 기록 S4와 정리 RP가 PlanCheck를 쌓고, R4가 다음 계획을 고른다. ──

/** S4·RP에서 받은 답. 관찰 계획은 reach가 null이고 순간 칩만 있다(「잘 모르겠어요」면 빈 배열) */
export interface PlanAnswer {
  reach: PlanReach | null;
  blankMoments: Moment[];
}

/** 그 수련에 이 계획의 회고가 있으면 그 답 */
export function answerFor(checks: PlanCheck[], planId: string, sessionId: string): PlanAnswer | null {
  const c = checks.find((x) => x.planId === planId && x.sessionId === sessionId);
  return c === undefined ? null : { reach: c.reach, blankMoments: c.blankMoments };
}

/**
 * 회고를 쓰거나 고친다. 수련 하나에 계획 회고 하나(같은 수련의 앞 답은 바뀐다).
 * `answer`가 null이면(칩을 다 풀면) 그 수련의 회고를 지운다: 아무것도 안 고른 것은 회고가 아니다.
 */
export function upsertPlanCheck(
  checks: PlanCheck[],
  input: { id: string; planId: string; sessionId: string; date: DateString; editedIn: PlanCheck['editedIn'] },
  answer: PlanAnswer | null,
): PlanCheck[] {
  const rest = checks.filter((c) => !(c.planId === input.planId && c.sessionId === input.sessionId));
  if (answer === null) return rest;
  const prev = checks.find((c) => c.planId === input.planId && c.sessionId === input.sessionId);
  return [
    ...rest,
    {
      id: prev?.id ?? input.id,
      planId: input.planId,
      sessionId: input.sessionId,
      date: input.date,
      reach: answer.reach,
      blankMoments: answer.blankMoments,
      editedIn: input.editedIn,
    },
  ];
}

/** 빠른 기록·회고에서 계획 칩을 받을 계획인가. 복귀 계획은 느낌만 받는다(설계 11-3) */
export function asksPlanAnswer(plan: SparringPlan | undefined): plan is SparringPlan {
  return plan !== undefined && (plan.kind === 'observe' || (plan.kind === 'moment' && plan.moment !== undefined));
}

/** 「어디서 하얘졌어요?」 순간 칩(설계 6-3). 「잘 모르겠어요」는 저장하지 않는다(빈 배열) */
export const BLANK_MOMENT_LABEL: Record<Moment, string> = {
  grip: '잡기 싸움에서',
  move: '잡고 움직일 때',
  chain: '기술이 막혔을 때',
  defend: '상대가 공격해 올 때',
};
export const BLANK_UNSURE_LABEL = '잘 모르겠어요';

/**
 * 그날 대련 답의 한 줄(고치기 시트에서 접어 둘 때, 스펙 8-5). 「잡기 싸움에서 얼어붙었어요」·「한 번 걸어 봤어요」.
 * 관찰 목표에 「잘 모르겠어요」로 답했으면 그 말 그대로.
 */
export function answerSummary(plan: PlanContent, answer: PlanAnswer): string {
  if (answer.reach !== null) {
    const label = reachChoices(plan).find((c) => c.reach === answer.reach)?.label;
    if (label !== undefined) return label;
  }
  if (answer.blankMoments.length > 0) {
    return `${answer.blankMoments.map((m) => BLANK_MOMENT_LABEL[m]).join(', ')} 얼어붙었어요`;
  }
  return BLANK_UNSURE_LABEL;
}

/** 저장 토스트(설계 11-3, 12-4). 막힘 칩에 위로·평가를 붙이지 않는다 */
/**
 * 빠른 기록 저장 토스트. 기술도 이름 없는 메모도 없으면(`hasTechniques` false) 정리할 것이 없어 「정리는 …」을 빼고,
 * 계획 답도 없으면 「다녀온 날로 남겼어요」(스펙 3).
 */
export function savedToast(plan: SparringPlan | undefined, answer: PlanAnswer | null, hasTechniques = true): string {
  if (!hasTechniques && answer === null) return '다녀온 날로 남겼어요';
  const reach = savedReachLine(plan, answer);
  if (reach !== null) return `저장했어요 · ${reach}`;
  return hasTechniques ? '저장했어요. 정리는 출퇴근길에 몇 분이면 돼요' : '저장했어요';
}

/**
 * 저장 알림과 저장 화면(8차 써 보기 1)의 「저장했어요 · …」 한 줄. 고른 칩에 맞춘다(9차 써 보기 4): 「목표대로 해 봤어요」는
 * 해 봤어요(tried)를 골랐을 때만, 「잡았는데 금방 끊겼어요」처럼 해 봤는데 막힌 칩은 고른 말 그대로. 막힘 칩(얼어붙음·못 알아챔 등)은
 * 위로·평가를 붙이지 않고 null(설계 11-3)
 */
export function savedReachLine(plan: SparringPlan | undefined, answer: PlanAnswer | null): string | null {
  if (plan?.kind !== 'moment' || answer?.reach == null || reachOutcome(answer.reach) !== 'success') return null;
  if (plan.shape === 'ask') return '물어봤어요';
  if (answer.reach === 'tried-blocked') return reachChoices(plan).find((c) => c.reach === 'tried-blocked')?.label ?? null;
  return plan.moment === 'move' || plan.moment === 'chain' ? '목표대로 한 번 걸어 봤어요' : '목표대로 해 봤어요';
}

/** 「루프가 닫힌 수련」 수(설계 8장). 검증 데이터에 숫자로만 보인다(비율 없음) */
export function loopClosedCount(sessions: Session[], plans: SparringPlan[], checks: PlanCheck[]): number {
  return sessions.filter((s) => isLoopClosed(s, plans, checks)).length;
}

/** 한 단계 쉽게 후보 두 개까지(설계 3-2 R4: 첫 후보, 둘째 후보). 둘째는 첫 후보를 한 번 더 쉽게 한 것. 지금 문장과 같은 것은 뺀다 */
export function easierCandidates(
  plan: PlanContent,
  reason: StuckReason | null,
  ctx: SuggestContext,
  settle: (c: PlanContent) => PlanContent = (c) => c,
): PlanSuggestion[] {
  const seen = new Set([assembleSentence(plan)]);
  const out: PlanSuggestion[] = [];
  let from: PlanContent = plan;
  let why: StuckReason | null = reason;
  for (let i = 0; i < 3 && out.length < 2; i += 1) {
    const s = easierSuggestion(from, why, ctx);
    if (s === null) break;
    const content = settle(s.content);
    const sentence = assembleSentence(content);
    if (!seen.has(sentence)) {
      seen.add(sentence);
      out.push({ origin: 'easier', content });
    }
    from = content;
    why = null;
  }
  return out;
}

export type NextChoiceKind = 'keep' | 'next' | 'easier' | 'redo' | 'pick' | 'fill';

/** 회고 R4 「다음 계획」 카드 하나 */
export interface NextChoice {
  key: string;
  kind: NextChoiceKind;
  /** 카드 위 꼬리표 */
  tag: string;
  /** 큰 글씨 */
  title: string;
  /** 무엇이 달라지는지 한 줄 */
  note: string | null;
  /** 빈 칸 없이 조립된 초안이면 R4에서 바로 확정한다(1탭) */
  content?: PlanContent;
  origin?: PlanOrigin;
  /** 칸을 채워야 하면 계획 만들기로 간다 */
  route?: { moment?: Moment; from?: 'next' | 'easier' | 'redo' };
}

/** 쉽게 후보가 지금 계획에서 무엇을 바꾸는지(화면 한 줄) */
function easierNote(from: PlanContent, to: PlanContent): string {
  if (to.moment !== from.moment) return '앞 순간으로';
  if (to.shape === 'ask' && from.shape !== 'ask') return '사범님께 묻기로';
  if (to.shape === 'simple' && from.shape !== 'simple') return '신호 빼고 걸어 보기만';
  if (from.hasGripHead === true && to.hasGripHead !== true) return '잡기 머리 떼기';
  if (to.trigger !== undefined && to.trigger.text !== from.trigger?.text) return '같은 기술, 다른 신호';
  return '더 짧게';
}

/**
 * R4 선택지(설계 3-2 표). 위가 기본 선택이다. 판정 next·easier면 그 후보가 맨 위, 나머지는 「이 계획 한 번 더」가 맨 위.
 * 「한 번 더」로 넘긴 제안은 새 회고가 생기기 전까지 위로 올리지 않는다(설계 7-3, `isSuggestionVisible`).
 * `settle`은 칸 재료(힘 줄 곳·신호 하나면 자동 선택)를 맞추는 함수로, 가이드를 쓰는 화면이 넘긴다.
 */
export function nextPlanChoices(
  plan: SparringPlan,
  verdict: PlanVerdict,
  ctx: SuggestContext,
  settle: (c: PlanContent) => PlanContent = (c) => c,
): NextChoice[] {
  const keep: NextChoice = { key: 'keep', kind: 'keep', tag: '이 목표 한 번 더', title: plan.sentence, note: null };
  const redo: NextChoice = {
    key: 'redo',
    kind: 'redo',
    tag: '직접 고르기',
    title: '처음부터 다시 고르기',
    note: null,
    route: { from: 'redo' },
  };
  const fromSuggestion = (key: string, s: PlanSuggestion, tag: string, note: string | null): NextChoice => {
    const content = settle(s.content);
    const sentence = assembleSentence(content);
    const isComplete = !sentence.includes(BLANK);
    return {
      key,
      kind: s.origin,
      tag: content.moment !== undefined ? `${tag} · ${MOMENT_LABEL[content.moment]}` : tag,
      title: isComplete ? sentence : content.moment !== undefined ? MOMENT_FORM[content.moment] : sentence,
      note: isComplete ? ([note, ...planCaveats(content)].filter(Boolean).join(' · ') || null) : '칸을 채우러 목표 정하기로 가요',
      ...(isComplete
        ? { content, origin: s.origin }
        : { route: { moment: content.moment, from: s.origin === 'next' ? 'next' : 'easier' } }),
    };
  };

  switch (verdict.kind) {
    case 'next': {
      const s = nextSuggestion(plan, ctx);
      if (s === null) return [keep, redo];
      return [fromSuggestion('next', s, '다음 순간', plan.moment === 'defend' ? '다른 기술로 다시' : null), keep, redo];
    }
    case 'easier': {
      const cands = easierCandidates(plan, verdict.reason, ctx, settle);
      return [
        ...cands.map((c, i) => fromSuggestion(`easier-${i}`, c, '한 단계 쉽게', easierNote(plan, c.content))),
        keep,
      ];
    }
    case 'fill':
      return [
        {
          key: 'fill',
          kind: 'fill',
          tag: '사범님 답으로',
          title: '답 적고 목표 채우기',
          note: null,
          route: { moment: plan.moment },
        },
        keep,
      ];
    case 'pick':
      return [
        {
          key: 'pick',
          kind: 'pick',
          tag: '추천 순간',
          title: MOMENT_LABEL[verdict.moment],
          note: momentReasonText(verdict.reason),
          route: { moment: verdict.moment },
        },
        { ...redo, title: '다른 순간 고르기', route: {} },
        { ...keep, tag: '그대로', title: '한 번 더 봐 두기' },
      ];
    default:
      return [keep, redo];
  }
}

/** R4 머리 아래 판정 한 줄(설계 11-4). 숫자·비율 없이 */
export function verdictLine(plan: SparringPlan, verdict: PlanVerdict): string | null {
  const copy = verdictCopy(plan, verdict);
  if (copy !== null) return copy.title;
  if (verdict.kind === 'too-early') return verdict.counted === 1 ? '아직 한 번이에요' : null;
  return '이대로 한 번 더 가 봐요';
}

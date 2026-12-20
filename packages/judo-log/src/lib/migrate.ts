import {
  SCHEMA_VERSION,
  type AppState,
  type Card,
  type Checkin,
  type InstructorQuestion,
  type OrganizeDraft,
  MOMENTS,
  type Moment,
  type PlanCheck,
  type PlanReach,
  type Session,
  type SparringPlan,
  type TechniqueNote,
} from '../types';
import { toCurrentTechniqueId } from '../data/technique-id-map';
import { currentSeedContent } from '../data/seed-cards';
import { hasDraftWriting, sanitizeOrganizeDraft } from './organize';
import { syncPlanCards } from './plan-cards';
import { linkMemos } from './records';
import { sanitizeRecentViews } from './recent-views';
import { dedupeStepCards } from './step-cards';

/**
 * 저장 데이터의 형태 확인과 스키마 이전. 전부 순수 함수다(localStorage는 `storage.ts`만 만진다).
 *
 * 복구 방침(v1에서 이어받음): 저장된 JSON은 예전 버전의 앱이 썼거나 사용자가 직접 건드렸을 수
 * 있어 신뢰하지 않는다. **최상위 키 단위로** 형태를 확인하고, 어긋나면 그 키만 초기값으로 되돌린다.
 * 한 키가 깨졌다고 나머지 기록까지 버리지 않는다.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeWeekdays(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const days = value.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6);
  return [...new Set(days)].sort((a, b) => a - b);
}

function sanitizeCheckins(value: unknown): Checkin[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (c): c is Checkin => isRecord(c) && typeof c.date === 'string' && (c.answer === 'went' || c.answer === 'missed'),
  );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isMoment(value: unknown): value is Moment {
  return typeof value === 'string' && (MOMENTS as readonly string[]).includes(value);
}

function sanitizeQuestions(value: unknown): InstructorQuestion[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((q): InstructorQuestion[] => {
    if (
      !isRecord(q) ||
      typeof q.id !== 'string' ||
      (q.techniqueId !== undefined && typeof q.techniqueId !== 'string') ||
      typeof q.text !== 'string' ||
      q.text.trim() === '' ||
      typeof q.addedAt !== 'string' ||
      !ISO_DATE.test(q.addedAt) ||
      seen.has(q.id)
    ) {
      return [];
    }
    seen.add(q.id);
    const out: InstructorQuestion = {
      id: q.id,
      text: q.text,
      origin: q.origin === 'template' || q.origin === 'mine' ? q.origin : 'guide',
      addedAt: q.addedAt,
    };
    if (typeof q.techniqueId === 'string') out.techniqueId = q.techniqueId;
    if (typeof q.planId === 'string') out.planId = q.planId;
    if (isMoment(q.moment)) out.moment = q.moment;
    if (typeof q.answeredAt === 'string' && ISO_DATE.test(q.answeredAt)) out.answeredAt = q.answeredAt;
    // 사범님 답(스펙 14). 이 두 줄이 없으면 다시 열 때·백업을 가져올 때 답이 사라진다. 답은 답 들은 날이 있을 때만
    if (out.answeredAt !== undefined && typeof q.answer === 'string' && q.answer.trim() !== '') {
      out.answer = q.answer;
      if (typeof q.answerCardId === 'string') out.answerCardId = q.answerCardId;
    }
    return [out];
  });
}

const PLAN_KINDS = ['moment', 'observe', 'return'];
const PLAN_STATUSES = ['active', 'graduated', 'replaced', 'paused'];
const REACHES: PlanReach[] = ['tried', 'tried-blocked', 'asked', 'froze', 'missed', 'blank', 'forgot', 'not-asked', 'no-chance'];

/**
 * 계획은 형태가 맞는 것만 남긴다. 활성이 둘 이상이면(손으로 고친 백업 등) 가장 늦게 만든 것만 활성으로 둔다.
 * 「활성은 늘 0개 또는 1개」라는 불변식을 저장 경계에서 지킨다.
 */
function sanitizePlans(value: unknown): SparringPlan[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const plans = value.flatMap((p): SparringPlan[] => {
    if (
      !isRecord(p) ||
      typeof p.id !== 'string' ||
      seen.has(p.id) ||
      !PLAN_KINDS.includes(p.kind as string) ||
      !PLAN_STATUSES.includes(p.status as string) ||
      typeof p.sentence !== 'string' ||
      typeof p.createdAt !== 'string' ||
      typeof p.windowStart !== 'string' ||
      !ISO_DATE.test(p.windowStart) ||
      (p.kind === 'moment' && !isMoment(p.moment))
    ) {
      return [];
    }
    seen.add(p.id);
    return [
      {
        ...(p as unknown as SparringPlan),
        isEdited: p.isEdited === true,
        questionIds: Array.isArray(p.questionIds) ? p.questionIds.filter((x): x is string => typeof x === 'string') : [],
      },
    ];
  });
  const active = plans.filter((p) => p.status === 'active').sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const keep = active[0]?.id;
  return plans.map((p) => (p.status === 'active' && p.id !== keep ? { ...p, status: 'replaced' } : p));
}

function sanitizePlanChecks(value: unknown): PlanCheck[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((c): PlanCheck[] => {
    if (
      !isRecord(c) ||
      typeof c.id !== 'string' ||
      typeof c.planId !== 'string' ||
      typeof c.sessionId !== 'string' ||
      typeof c.date !== 'string' ||
      !ISO_DATE.test(c.date) ||
      !(c.reach === null || REACHES.includes(c.reach as PlanReach))
    ) {
      return [];
    }
    return [
      {
        id: c.id,
        planId: c.planId,
        sessionId: c.sessionId,
        date: c.date,
        reach: c.reach as PlanReach | null,
        blankMoments: Array.isArray(c.blankMoments) ? c.blankMoments.filter(isMoment) : [],
        editedIn: c.editedIn === 'reflection' ? 'reflection' : 'quick-log',
      },
    ];
  });
}

function withRecentViews(list: string[] | undefined): Pick<AppState, 'recentViews'> {
  return list === undefined ? {} : { recentViews: list };
}

/** 키 단위 복구. v1과 v2 모두 이 함수를 거친다. 예전에 겹쳐 만든 「순서」 카드를 한 장으로 모으고,
 * 활성 계획에 심상 카드가 없으면(U5 전 데이터) 여기서 만든다. 어느 기록에서 썼는지 모르는 예전 메모는 여기서 잇는다(`linkMemos`). */
/** 「다시 봄」 기록. 모양이 맞는 것만 남기고, 남은 게 없으면 키를 만들지 않는다 */
function withReviewSeen(value: unknown): Pick<AppState, 'reviewSeen'> {
  if (!Array.isArray(value)) return {};
  const list = value.filter(
    (e): e is { cardId: string; date: string } => isRecord(e) && typeof e.cardId === 'string' && typeof e.date === 'string' && ISO_DATE.test(e.date),
  );
  return list.length > 0 ? { reviewSeen: list.map(({ cardId, date }) => ({ cardId, date })) } : {};
}

/** 하던 복습. 선택 키 `repeated`(스펙 8-6)는 문자열 배열일 때만 남긴다. 나머지는 예전처럼 그대로 읽는다 */
function sanitizeReviewProgress(value: Record<string, unknown>): AppState['reviewProgress'] {
  const { repeated, ...rest } = value;
  const progress = rest as unknown as NonNullable<AppState['reviewProgress']>;
  if (Array.isArray(repeated) && repeated.every((id) => typeof id === 'string')) {
    return repeated.length > 0 ? { ...progress, repeated } : progress;
  }
  return progress;
}

export function reconcile(raw: unknown, fallback: AppState): AppState {
  if (!isRecord(raw)) return fallback;
  const settings = isRecord(raw.settings) ? raw.settings : {};
  const sessions = Array.isArray(raw.sessions) ? (raw.sessions as Session[]) : fallback.sessions;

  const state = dedupeStepCards({
    schemaVersion: SCHEMA_VERSION,
    cards: Array.isArray(raw.cards) ? (raw.cards as Card[]) : fallback.cards,
    sessions,
    notes: isRecord(raw.notes) ? (raw.notes as AppState['notes']) : fallback.notes,
    reps: isRecord(raw.reps) ? (raw.reps as AppState['reps']) : fallback.reps,
    reviewLog: Array.isArray(raw.reviewLog) ? (raw.reviewLog as AppState['reviewLog']) : fallback.reviewLog,
    settings: {
      trainingWeekdays: sanitizeWeekdays(settings.trainingWeekdays),
      autoplayVideo: typeof settings.autoplayVideo === 'boolean' ? settings.autoplayVideo : false,
      // 8차 써 보기 5 선택 키. 없거나 깨졌으면 키를 만들지 않는다
      ...(typeof settings.weekdaysSetOn === 'string' && ISO_DATE.test(settings.weekdaysSetOn)
        ? { weekdaysSetOn: settings.weekdaysSetOn }
        : {}),
    },
    reviewProgress: isRecord(raw.reviewProgress) ? sanitizeReviewProgress(raw.reviewProgress) : null,
    checkins: sanitizeCheckins(raw.checkins),
    questions: sanitizeQuestions(raw.questions),
    // 계획 키가 아예 없으면(6라운드 전 데이터) 첫 사용과 같은 관찰 계획(fallback)으로 시작한다.
    plans: Array.isArray(raw.plans) ? sanitizePlans(raw.plans) : fallback.plans,
    planChecks: sanitizePlanChecks(raw.planChecks),
    planOffWeeks: Array.isArray(raw.planOffWeeks)
      ? [...new Set(raw.planOffWeeks.filter((w): w is string => typeof w === 'string' && ISO_DATE.test(w)))]
      : [],
    // 스펙 4. 없으면(그 전 데이터) 쉬는 주 없음
    restWeeks: Array.isArray(raw.restWeeks)
      ? [...new Set(raw.restWeeks.filter((w): w is string => typeof w === 'string' && ISO_DATE.test(w)))].sort()
      : [],
    organizeDraft: sanitizeOrganizeDraft(raw.organizeDraft, sessions),
    // 밀려난 초안(선택 키). 기록마다 하나, 지금 초안과 같은 기록은 뺀다. 없으면 키를 만들지 않는다
    ...withParkedDrafts(raw.parkedDrafts, raw.organizeDraft, sessions),
    // 스펙 7-1 선택 키. 없으면 키를 만들지 않는다(그 전 저장값과 같은 모양)
    ...withRecentViews(sanitizeRecentViews(raw.recentViews)),
    // 스펙 8-4 선택 키. 없거나 깨졌으면 키를 만들지 않는다(기존 사용자 화면 그대로)
    ...(typeof raw.firstLogDate === 'string' && ISO_DATE.test(raw.firstLogDate) ? { firstLogDate: raw.firstLogDate } : {}),
    // 스펙 8-6 선택 키. 없거나 비었으면 키를 만들지 않는다
    ...withReviewSeen(raw.reviewSeen),
  });
  return syncPlanCards(linkMemos(pairAnswerCards(state)));
}

/**
 * 사범님 답과 카드의 짝 맞추기(스펙 14 1-3). `answerCardId`가 가리키는 카드가 없으면 `answerCardId`만 뺀다(답 글은 남긴다).
 * 반대로 질문이 없는 「사범님 답」 카드는 그대로 둔다(복습은 계속된다).
 */
function pairAnswerCards(state: AppState): AppState {
  const ids = new Set(state.cards.map((c) => (isRecord(c) ? c.id : undefined)));
  if (!state.questions.some((q) => q.answerCardId !== undefined && !ids.has(q.answerCardId))) return state;
  return {
    ...state,
    questions: state.questions.map((q) => {
      if (q.answerCardId === undefined || ids.has(q.answerCardId)) return q;
      const { answerCardId: _gone, ...rest } = q;
      return rest;
    }),
  };
}

/** v1이 만든 「순서」 카드 앞면은 반말이다. 같은 틀이면 해요체로 바꾼다. 사용자가 쓴 문장은 건드리지 않는다. */
const V1_STEP_FRONT = /^(.+)를 (\d+)단계로 떠올려봐$/;

function migrateCard(card: Card): Card {
  const next: Card = { ...card };
  if (typeof next.techniqueId === 'string') next.techniqueId = toCurrentTechniqueId(next.techniqueId);

  if (next.isSeed === true) {
    // 기본 제공 카드는 앱이 쓴 문구다. 현재 문구로 바꿔 끼우고, 복습 간격(step·dueDate)은 그대로 둔다.
    const seed = currentSeedContent(next.id);
    if (seed !== undefined) {
      next.type = seed.type;
      next.front = seed.front;
      if (seed.back === undefined) delete next.back;
      else next.back = seed.back;
      if (seed.techniqueId === undefined) delete next.techniqueId;
      else next.techniqueId = seed.techniqueId;
    }
  } else if (next.type === '순서' && typeof next.front === 'string') {
    const match = V1_STEP_FRONT.exec(next.front);
    if (match !== null) next.front = `${match[1]}를 ${match[2]}단계로 떠올려 보세요`;
  }
  return next;
}

function migrateSession(session: Session): Session {
  if (!Array.isArray(session.techniqueIds)) return session;
  return { ...session, techniqueIds: [...new Set(session.techniqueIds.map(toCurrentTechniqueId))] };
}

/** 키를 새 ID로 옮긴다. 두 옛 ID가 한 새 ID로 모이면 합친다(지금 표에는 그런 경우가 없지만 대비). */
function remapKeys<T>(record: Record<string, T>, merge: (a: T, b: T) => T): Record<string, T> {
  const out: Record<string, T> = {};
  Object.entries(record).forEach(([key, value]) => {
    const id = toCurrentTechniqueId(key);
    const existing = out[id];
    out[id] = existing === undefined ? value : merge(existing, value);
  });
  return out;
}

export interface MigrationSummary {
  sessions: number;
  cards: number;
}

/**
 * v1(`judo-log:state:v1`) → v2.
 *
 * - 기술 ID를 통합 DB의 ID로 옮긴다: 카드, 세션, 메모·연습 횟수의 키
 * - 모르는 기술 ID는 버리지 않고 그대로 둔다(화면은 이름 대신 ID를 보여 준다)
 * - 기본 제공 카드 문구를 현재 문구(해요체)로 바꾼다. 복습 간격은 그대로
 * - 옛 ID와 새 ID로 나뉘어 있던 「순서」 카드가 같은 기술로 모이면 한 장만 남긴다
 * - 새 키(`checkins`, `questions`)는 빈 값으로, `settings.autoplayVideo`는 끔으로 시작한다(S씨 써 보기 7)
 */
export function migrateV1(raw: unknown, fallback: AppState): AppState {
  const base = reconcile(raw, fallback);
  // 기술 ID를 옮긴 뒤 한 번 더 잇는다(옛 ID로는 기록과 맞지 않았다)
  return linkMemos(dedupeStepCards({
    ...base,
    cards: base.cards.map((c) => (isRecord(c) ? migrateCard(c) : c)),
    sessions: base.sessions.map((s) => (isRecord(s) ? migrateSession(s) : s)),
    notes: remapKeys<TechniqueNote[]>(base.notes, (a, b) =>
      [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])].sort((x, y) => (x.date < y.date ? 1 : -1)),
    ),
    reps: remapKeys<number>(base.reps, (a, b) => (Number(a) || 0) + (Number(b) || 0)),
  }));
}

/** 저장된 값이 어느 버전이든 v2로 올린다. 버전 표시가 없으면 v1로 본다. */
export function upgrade(raw: unknown, fallback: AppState): AppState {
  if (isRecord(raw) && raw.schemaVersion === SCHEMA_VERSION) return reconcile(raw, fallback);
  return migrateV1(raw, fallback);
}

/** 이전 결과를 사용자에게 알릴 때 쓰는 숫자. 기본 제공 카드는 세지 않는다. */
export function summarize(state: AppState): MigrationSummary {
  return {
    sessions: state.sessions.length,
    cards: state.cards.filter((c) => c.isSeed !== true).length,
  };
}

/** 밀려난 초안 복구. 깨졌거나 없어진·정리 끝난 기록의 것, 쓰던 글이 없는 것은 버린다 */
function withParkedDrafts(raw: unknown, active: unknown, sessions: Session[]): { parkedDrafts?: OrganizeDraft[] } {
  if (!Array.isArray(raw)) return {};
  const activeId = isRecord(active) && typeof active.sessionId === 'string' ? active.sessionId : null;
  const seen = new Set<string>();
  const list = raw.flatMap((d): OrganizeDraft[] => {
    const clean = sanitizeOrganizeDraft(d, sessions);
    if (clean === null || clean.sessionId === activeId || seen.has(clean.sessionId) || !hasDraftWriting(clean)) return [];
    seen.add(clean.sessionId);
    return [clean];
  });
  return list.length > 0 ? { parkedDrafts: list } : {};
}

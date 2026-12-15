import type { Card, Grade, ReviewLogEntry } from '../types';
import { addDays, diffDays, nextTrainingDate, startOfWeek, type DateString } from './date';

/** 기획서 8장의 기본 간격. step은 이 배열의 인덱스(0-based)다. */
export const INTERVALS = [1, 3, 7, 14, 30];

/** 하루 상한. 밀린 카드가 50장이면 앱을 아예 안 열기 때문에 잘라준다. */
export const DAILY_LIMIT = 20;

/**
 * 내 카드가 있는 날, 기본 카드는 내 카드와 합쳐 이 장수까지만 채운다(스펙 6-3). 매일 10장이 기본 카드로 차 있으면
 * 내 카드가 앞에 있어도 「대부분 남의 카드」라서다. 못 본 기본 카드는 복습일이 지난 채로 다음 날로 넘어간다.
 * 그날 기본 카드는 기본 카드가 아닌 카드 수도 넘지 않는다(절반 이하, 복습 흐름 3 PO 결정 2026-12-16, `buildQueue`).
 */
export const SEED_FILL = 10;

/**
 * 「내 카드」: 정리로 만든 카드. 기본 카드(`isSeed`)와 계획 카드(`planId`)가 아닌 것(스펙 6).
 * 계획 카드는 따로 센다.
 */
export function isOwnCard(card: Card): boolean {
  return card.isSeed !== true && card.planId === undefined;
}

/** 다음 수련 며칠 전부터 카드를 앞당길지 (기획서 8장: 1~2일 전) */
const BOOST_WINDOW_DAYS = 2;

function clampStep(step: number): number {
  return Math.min(Math.max(step, 0), INTERVALS.length - 1);
}

/** 그 단계의 간격(일) */
export function intervalDays(step: number): number {
  return INTERVALS[clampStep(step)] ?? 1;
}

/**
 * 이 평가를 주면 다음 복습이 며칠 뒤가 되는지.
 * 「까먹음」 간격 초기화 / 「애매하다」 같은 간격 한 번 더 / 「기억남」 다음 단계.
 * 평가 버튼 밑에 미리 보여줘서 사용자가 시스템을 신뢰하게 만드는 값이기도 하다.
 */
export function nextIntervalDays(step: number, grade: Grade): number {
  if (grade === 0) return intervalDays(0);
  return intervalDays(grade === 1 ? step : step + 1);
}

/** 평가 결과를 카드에 실제로 반영한다. 프로토타입과 달리 배열에서 빼지 않고 dueDate를 옮긴다. */
export function applyGrade(card: Card, grade: Grade, today: DateString): Card {
  const nextStep = grade === 0 ? 0 : clampStep(grade === 1 ? card.step : card.step + 1);
  return { ...card, step: nextStep, dueDate: addDays(today, nextIntervalDays(card.step, grade)) };
}

/** 지금 떠올릴 대련 계획(`plan-cards.ts`의 `rehearsalOf`) */
export interface Rehearsal {
  planId: string;
  /** 계획을 정한 날 */
  madeOn: DateString;
  /** 수련 며칠 전부터 올릴지. 보통 1, 계획을 거듭 잊었으면 2 */
  leadDays: number;
}

export interface QueueOptions {
  today: DateString;
  trainingWeekdays: number[];
  /** 최근 세션에서 태그한 기술. 다음 수련에 또 나올 가능성이 높다고 본다. */
  recentTechniqueIds: string[];
  /** 그날 이미 복습한 카드를 가려내는 데 쓴다 */
  reviewLog: ReviewLogEntry[];
  /** 수련 기록이 있는 날. 계획 카드를 올릴지 정할 때만 쓴다 */
  sessionDates?: DateString[];
  /** 없으면 계획 카드를 올리지 않는다 */
  rehearsal?: Rehearsal | null;
  /**
   * 쉬는 주의 월요일(기록이 있는 주는 뺀 것, 스펙 4). 그 주에는 수련일 기준으로 앞당기지 않고 계획 카드도 앞에 올리지 않는다.
   * 날짜마다 따로 보므로 `nextReviewDate`처럼 앞날을 넘겨 볼 때도 같은 판정이다
   */
  restWeeks?: DateString[];
  /** 복귀 중(`isReturnMode`). 쉬기 전 계획의 카드를 앞에 올리지 않는다 */
  isReturn?: boolean;
  /** 하루 장수 상한. 없으면 `DAILY_LIMIT`. 복귀 중과 복귀한 주는 계획 카드까지 합쳐 5장(`RETURN_LIMIT`) */
  limit?: number;
  /** false면 기본 카드(`isSeed`)를 오늘 큐에 넣지 않는다(첫 기록 다음 날부터, `seedsAllowed`). 없으면 넣는다 */
  seeds?: boolean;
}

/** 이 날이나 그 수련일이 쉬는 주에 드는가 */
function isRestOn(date: DateString | null, restWeeks: DateString[] | undefined): boolean {
  return date !== null && restWeeks !== undefined && restWeeks.includes(startOfWeek(date));
}

/**
 * 활성 계획 카드를 그날 큐 맨 앞에 올릴지 정하는 **단 하나의 판정**(설계 9장). 조건을 더할 때 여기만 고친다.
 * 큐·정리 끝 문구·「이어서 복습 N장」·Dock 숫자·계획 저장 알림이 모두 이것을 쓴다.
 *
 * - 쉬는 주(오늘이나 그 수련일이 든 주)에는 앞당기지 않는다. 복귀 중에는 쉬기 전 계획을 올리지 않는다(스펙 4)
 * - 다음 수련 전날(`leadDays`)과 당일. 요일이 매번 다르면 본 날부터 2일마다
 * - 계획을 정한 그날은 올리지 않는다. 방금 정한 문장이다
 * - 오늘 다녀온 기록이 있으면 오늘은 수련일로 치지 않는다. 다음 수련이 내일이면 전날로 올린다
 * - 오늘 이미 떠올렸으면(`Card.rehearsedAt`) 올리지 않는다. 전날 봤어도 당일에는 다시 올린다
 */
export function planFirstRule({
  today,
  trainingWeekdays,
  sessionDates = [],
  rehearsal,
  restWeeks,
  isReturn = false,
}: QueueOptions): (card: Card) => boolean {
  if (rehearsal == null || rehearsal.madeOn >= today) return () => false;
  if (isReturn || isRestOn(today, restWeeks)) return () => false;
  const isMine = (card: Card) => card.planId === rehearsal.planId && card.archivedAt === undefined;
  const hasTrained = sessionDates.includes(today);

  if (trainingWeekdays.length === 0) {
    return (card) =>
      isMine(card) && !hasTrained && (card.rehearsedAt === undefined || diffDays(card.rehearsedAt, today) >= 2);
  }
  const training = nextTrainingDate(hasTrained ? addDays(today, 1) : today, trainingWeekdays);
  const isNear = training !== null && diffDays(today, training) <= rehearsal.leadDays && !isRestOn(training, restWeeks);
  return (card) => isNear && isMine(card) && card.rehearsedAt !== today;
}

/** 간격 반복을 따르는 카드인지. 활성 계획 카드와 보관한 카드는 복습일로 나오지 않는다. */
function isSpaced(card: Card, rehearsal: QueueOptions['rehearsal']): boolean {
  if (card.archivedAt !== undefined) return false;
  return card.planId === undefined || card.planId !== rehearsal?.planId;
}

/**
 * 그날 간격을 무시하고 앞당길 카드인지 판정하는 함수를 만든다. 수련이 1~2일 앞이고 최근 배운 기술의 카드여야 한다.
 * 그날 정리로 만들거나 당긴 카드와 그날 이미 복습한 카드는 뺀다. 방금 떠올린 것을 바로 또 묻지 않기 위해서다.
 * 그래서 수련 전날 정리한 카드는 그 수련 전에 다시 나오지 않는다(의도한 동작).
 * 쉬는 주(오늘이나 그 수련일이 든 주)에는 수련일 기준으로 앞당기지 않는다(스펙 4).
 */
function boostRule({ today, trainingWeekdays, recentTechniqueIds, reviewLog, restWeeks }: QueueOptions): (card: Card) => boolean {
  const training = nextTrainingDate(today, trainingWeekdays);
  const daysUntilTraining = training === null ? 0 : diffDays(today, training);
  if (daysUntilTraining <= 0 || daysUntilTraining > BOOST_WINDOW_DAYS) return () => false;
  if (isRestOn(today, restWeeks) || isRestOn(training, restWeeks)) return () => false;

  // 저장값은 믿지 않는다. 깨진 줄이 섞여 있어도 넘어간다(`migrate.ts` 복구 방침).
  const reviewed = new Set(reviewLog.filter((e) => e?.date === today).map((e) => e.cardId));
  return (card) =>
    card.techniqueId !== undefined &&
    recentTechniqueIds.includes(card.techniqueId) &&
    card.organizedAt !== today &&
    !reviewed.has(card.id);
}

/**
 * 이 카드가 실제로 다음에 나오는 날. 복습 큐와 같은 조건으로 하루씩 넘겨 본다(하루 상한은 세지 않는다).
 * 정리 끝 화면의 「내일 복습에 먼저 나와요」(`firstReviewDate`)와 복습 끝 「내 카드는 12월 23일(수)에」(`ownCardsBackOn`)가 이 값을 쓴다.
 */
export function nextReviewDate(card: Card, options: QueueOptions): DateString {
  let date = options.today;
  while (card.dueDate > date && !boostRule({ ...options, today: date })(card)) date = addDays(date, 1);
  return date;
}

export interface Queue {
  cards: Card[];
  /** 간격을 무시하고 앞당겨 넣은 카드 수 (화면에서 이유를 설명하기 위해) */
  boostedCount: number;
  /**
   * 상한에 걸려 오늘 큐에서 잘린 카드 수. 기본 카드 몫(`seedRoomOf`)으로 미룬 기본 카드는 세지 않는다(「밀린 카드」 문장을 띄우지 않게).
   * 오늘 몫을 이미 다 봤으면 큐는 비고 남은 것이 모두 여기 든다(내일 이어서 볼 카드)
   */
  deferredCount: number;
}

/** 오늘 이미 본 카드(평가한 카드와 떠올린 계획 카드). 하루 상한과 기본 카드 몫은 그날 본 것과 합쳐 센다 */
export function seenTodayIds(all: Card[], options: Pick<QueueOptions, 'today' | 'reviewLog'>): Set<string> {
  // 저장값은 믿지 않는다. 깨진 줄이 섞여 있어도 넘어간다(`migrate.ts` 복구 방침).
  const seen = new Set(options.reviewLog.filter((e) => e?.date === options.today).map((e) => e.cardId));
  all.forEach((c) => {
    if (c.rehearsedAt === options.today) seen.add(c.id);
  });
  return seen;
}

/**
 * 그날 기본 카드를 몇 장 더 넣을지(스펙 6-3, 복습 흐름 3). 내 카드(`isOwnCard`)가 그날 있으면(이미 봤거나 지금 큐에 있거나)
 * 기본 카드는 그날 기본 카드가 아닌 카드 수를 넘지 않고(한 번의 복습에서 절반 이하), 합쳐 `SEED_FILL`장도 넘지 않는다.
 * 그날 이미 본 장수와 합쳐 세므로, 오늘 몫을 끝낸 뒤 내 카드가 내일로 넘어가도 기본 카드가 새로 차오르지 않는다.
 */
function seedRoomOf(head: Card[], seen: Card[], seedCount: number): number {
  const seenSeeds = seen.filter((c) => c.isSeed === true).length;
  const others = head.length + seen.length - seenSeeds;
  const isOwnDay = head.some(isOwnCard) || seen.some(isOwnCard);
  if (!isOwnDay) return seedCount;
  return Math.max(0, Math.min(SEED_FILL - others, others) - seenSeeds);
}

/**
 * 오늘 복습할 카드를 고른다.
 *
 * 0. 활성 계획 카드. 올릴 날이면 맨 앞(조건은 `planFirstRule`)
 * 1. 다음 수련이 1~2일 앞이면, 최근 배운 기술의 카드를 간격 무시하고 앞당겨 넣는다(조건은 `boostRule`)
 * 2. 이어서 dueDate가 오늘 이하인 카드. 기본 카드가 아닌 것(내 카드) 먼저, 기본 카드는 그 뒤(스펙 6-2).
 *    앞당긴 기본 카드도 내 카드 뒤, 복습일이 된 기본 카드 앞이다(복습 흐름 3). 각 묶음 안은 연체가 오래된 것, 덜 익은 것 순
 * 3. 그날 내 카드(`isOwnCard`)가 있으면 기본 카드(앞당긴 것 포함)는 그날 기본 카드가 아닌 카드 수를 넘지 않고,
 *    합쳐 `SEED_FILL`장까지만(`seedRoomOf`). 계획 카드는 자르지 않고 장수에만 든다. 간격은 건드리지 않는다
 * 4. 20장에서 자름(복귀 중·복귀한 주는 `limit` 5장, 계획 카드 포함). **그날 이미 본 장수와 합쳐** 센다:
 *    오늘 몫(20장)을 끝냈으면 남은 카드는 모두 내일로 넘어가고 「이번 주」도 오늘은 끝난 것으로 보인다(복습 흐름 1)
 * 첫 기록 전과 첫 기록한 날(`seeds: false`)에는 기본 카드를 아예 넣지 않는다(스펙 8-4)
 *
 * 앞당긴 카드를 앞에 두는 이유: 목적이 시험 통과가 아니라 매트 위에서의 수행이라
 * 실전 직전 복습의 가치가 가장 높다(기획서 8장). 밀린 카드가 상한을 다 채워서
 * 정작 내일 쓸 기술이 잘려나가면 보정이 있으나 마나가 된다. 앞당김은 최근 세션에
 * 태그한 기술로만 좁혀져 있어 밀린 카드를 통째로 밀어내지도 않는다.
 */
export function buildQueue(all: Card[], options: QueueOptions): Queue {
  const { today } = options;
  // 첫 기록 전과 첫 기록한 날에는 기본 카드를 내지 않는다(스펙 8-4)
  const cards = options.seeds === false ? all.filter((c) => c.isSeed !== true) : all;

  const planFirst = cards.filter(planFirstRule(options));
  const spaced = cards.filter((c) => isSpaced(c, options.rehearsal));
  const due = spaced.filter((c) => c.dueDate <= today);
  const notDue = spaced.filter((c) => c.dueDate > today);

  due.sort((a, b) => {
    if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    return a.step - b.step;
  });

  const boosted = notDue.filter(boostRule(options)).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));

  const isSeed = (c: Card) => c.isSeed === true;
  const head = [...planFirst, ...boosted.filter((c) => !isSeed(c)), ...due.filter((c) => !isSeed(c))];
  const seedsInLine = [...boosted.filter(isSeed), ...due.filter(isSeed)];
  const seenIds = seenTodayIds(all, options);
  const seen = all.filter((c) => seenIds.has(c.id));
  const combined = [...head, ...seedsInLine.slice(0, seedRoomOf(head, seen, seedsInLine.length))];
  const cut = combined.slice(0, Math.max(0, (options.limit ?? DAILY_LIMIT) - seenIds.size));

  return {
    cards: cut,
    boostedCount: cut.filter((c) => boosted.includes(c)).length,
    deferredCount: combined.length - cut.length,
  };
}

/** 큐를 다 도는 데 걸리는 대략의 시간(분). "12장"보다 "4분"이 착수 장벽을 낮춘다. */
export function estimateMinutes(cardCount: number): number {
  // 심상 카드 30초를 포함해 장당 평균 20초쯤으로 잡는다.
  return Math.max(1, Math.round((cardCount * 20) / 60));
}

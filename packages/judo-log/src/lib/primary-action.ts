import { addDays, diffDays, startOfWeek, weekdayLabel, weekdayOf, type DateString } from './date';
import { estimateMinutes } from './scheduler';
import { FIRST_LOG_LABEL } from './first-week';

/**
 * Dock 주 버튼 규칙 (설계 3-4). 상태를 받아 주 버튼 하나와 「다음 할 일」을 돌려주는 순수 함수다.
 *
 * 시각은 받지 않는다(결정됨). 판단 재료는 오늘 날짜, 수련 요일, 휴식 주, 기록 유무,
 * 「어제 물었는지」뿐이다.
 *
 * | 순위 | 조건                                        | 주 버튼                       |
 * | 0    | 하다 만 흐름이 있다                           | 이어서 하기 · 복습 4/12        |
 * | 1    | 오늘이 수련일, 휴식 주 아님, 오늘 기록 없음      | 도장 다녀왔어요                |
 * | 2    | 지난 수련일 기록 없음, 아직 안 물음              | 어제 다녀왔어요?               |
 * |      | (수련 요일을 정한 날보다 앞선 수련일은 묻지 않음)  |                               |
 * | 3    | 정리 안 된 기록이 있다                        | 정리하기 · 오늘 · 어깨로메치기   |
 * | 4    | 활성 대련 계획 없음(아래 조건)                 | 대련 목표 정하기 · 약 1분       |
 * | 5    | 복습할 카드가 있다                            | 복습 12장 · 약 4분             |
 * |      | (계획 심상 카드 한 장뿐이면)                   | 목표 떠올리기 · 30초            |
 * | 6    | 할 일이 없다                                 | 도장 다녀왔어요 (secondary)    |
 * |      | (오늘 기록이 있으면)                           | 오늘 기록 고치기 (secondary)   |
 *
 * 순위 4(6라운드, 설계 4-2): 활성 계획 없음 · 휴식 주 아님 · 복귀 모드 아님 · 이번 주 「계획 없이」 안 고름.
 * 정리 뒤인 이유: 정리 흐름의 끝이 곧 다음 계획이다. 복습 앞인 이유: 계획은 1분이고 대련 전에만 쓸모가 있다.
 * 관찰 계획이 첫 사용에서 자동으로 서므로 자주 뜨지 않는 게 정상이다.
 * 계획은 「다음 할 일」(others)에 넣지 않는다. 이번 주 맨 위 계획 카드가 이미 그 버튼을 갖고 있다.
 *
 * 오늘 정리를 끝냈으면(오늘 기록이 있고 그중 정리 전이 없음, 9차 써 보기 2): 밀린 지난 기록만 남아도 순위 3을 건너뛴다.
 * 오늘 것을 끝내고 쉬고 싶은 밤에 지난 숙제를 큰 버튼으로 권하지 않는다. 밀린 기록은 이번 주 카드의 작은 줄(`laterOrganize`)로만.
 *
 * 쉬는 주(스펙 4): 순위 1·2·4를 건너뛴다. 정리와 복습은 남는다(다친 사람도 할 수 있다). 지난 쉬는 주의 수련일은 묻지 않는다.
 * 복귀 중(스펙 4): 수련일이면 순위 1이 먼저. 아니면 「가볍게 N장」이 정리보다 앞이고 정리는 이번 주 카드의 줄로만 보인다.
 * 순위 2·4는 건너뛴다. 오늘 5장을 끝내 볼 카드가 없으면 정리, 그것도 없으면 순위 6.
 *
 * 처음 연 사람(기록 0개, 스펙 8-4): 순위와 상관없이 「첫 기록 남기기 · 30초」(primary) 하나. 기본 카드는 아직 큐에 없고,
 * 요일을 골라 둔 수련일·「다녀왔어요?」도 첫 기록이 대신한다. 할 일 줄은 비운다(이번 주 카드에는 요일 줄만).
 *
 * 1단계에서 끼울 자리
 * - 순위 0에 「회고 2/3」 같은 다른 흐름: `ResumeState`에 flow를 더한다
 */

export interface ResumeState {
  flow: 'review';
  /** 이미 끝낸 장수 */
  done: number;
  total: number;
}

export interface PrimaryActionInput {
  today: DateString;
  /** 0=일 … 6=토. 비어 있으면 「요일이 매번 달라요」로 보고 순위 1·2를 끈다. */
  trainingWeekdays: number[];
  /** 이번 주가 쉬는 주인지(`rhythm.isRestWeek`) */
  isRestWeek: boolean;
  /** 쉬는 주의 월요일. 지난 쉬는 주의 수련일은 「다녀왔어요?」를 묻지 않는다 */
  restWeeks?: DateString[];
  /** 빠른 기록을 남긴 날짜들 */
  sessionDates: DateString[];
  /** 오늘 남긴 기록(둘이면 나중에 저장한 것). 있으면 순위 6이 「오늘 기록 고치기」다(스펙 2) */
  todaySessionId?: string | null;
  /** 「다녀왔어요?」를 이미 물어본 수련일 */
  checkedDates: DateString[];
  /** 정리 안 된 기록 수와 그 기록들에 붙은 기술 수(시간 어림용) */
  pendingSessions: number;
  /** 그중 오늘 기록 수. 오늘 기록이 있는데 이것이 0이면 오늘 정리는 끝났다(순위 3을 건너뛴다). 없으면 전처럼 */
  pendingToday?: number;
  pendingTechniques: number;
  /**
   * 정리하면 먼저 나올 기록이 어느 날 무엇인지(「오늘」·「어깨로메치기」). 주 버튼이 「정리하기 · 오늘 · 어깨로메치기」가 된다
   * (8차 써 보기 1). 없으면 전처럼 「정리하기 · 약 N분」. 버튼에 안 들어가면 줄인다(`organizeDockLabel`)
   */
  organizeTarget?: { day: string; name: string };
  /** Dock 주 버튼 글자가 들어갈 폭(px). 없으면 375 화면 기준 */
  dockLabelWidth?: number;
  /**
   * 수련 요일을 정한(바꾼) 날(`Settings.weekdaysSetOn`). 그 전 수련일은 「다녀왔어요?」로 묻지 않는다(8차 써 보기 5).
   * 없으면(그 전 저장값) 전처럼 묻는다
   */
  weekdaysSetOn?: DateString;
  /** 오늘 복습할 카드 수 */
  dueCards: number;
  /** 그중 활성 계획 카드가 맨 앞이거나(first) 그것뿐인지(only) */
  planCard?: 'only' | 'first' | null;
  /** 그중 내 카드(`isOwnCard`) 수. 이번 주 할 일 줄 「내 카드 N장부터」(스펙 6-4) */
  ownCards?: number;
  resume: ResumeState | null;
  /** 활성 대련 계획이 있는가(관찰·복귀 계획 포함) */
  hasActivePlan: boolean;
  /** 이번 주에 「이번 주는 계획 없이」를 골랐는가 */
  isPlanOffThisWeek: boolean;
  /** 복귀 중인가(`rhythm.isReturnMode`) */
  isReturnMode: boolean;
  /** 기록이 하나도 없다(`firstWeekStage` first, 스펙 8-4). 다른 순위를 모두 건너뛰고 「첫 기록 남기기 · 30초」 */
  isFirstUse?: boolean;
}

/** 오늘 기록이 이미 있을 때 같은 날 기록이 둘 생기지 않게 고치기로 연다(스펙 2) */
export const EDIT_TODAY_LABEL = '오늘 기록 고치기';
export const PLAN_ACTION_LABEL = '대련 목표 정하기 · 약 1분';
/** 볼 카드가 계획 심상 카드 한 장뿐일 때(설계 4-2) */
export const PLAN_REVIEW_LABEL = '목표 떠올리기 · 30초';

export type PrimaryAction =
  | { kind: 'resume'; flow: 'review'; label: string }
  | { kind: 'log'; date: DateString; label: string }
  | { kind: 'edit'; sessionId: string; label: string }
  | { kind: 'checkin'; date: DateString; label: string }
  | { kind: 'organize'; label: string; minutes: number }
  | {
      kind: 'review';
      label: string;
      count: number;
      minutes: number;
      planCard: 'only' | 'first' | null;
      /** 그중 내 카드 수 */
      ownCards: number;
    }
  | { kind: 'plan'; label: string; minutes: 1 };

export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DockPlan {
  rank: Rank;
  primary: PrimaryAction;
  /** 주 버튼은 순위 6(할 일 없음)일 때만 secondary다. */
  variant: 'primary' | 'secondary';
  /**
   * 주 버튼에 가려진 정리·복습. 순위 0~2가 Dock을 차지하면 본문에 「다음 할 일」로 한 줄씩 띄운다.
   */
  others: PrimaryAction[];
  /** 이번 주 할 일이 끝났는지(완료 상태 표시용) */
  isAllDone: boolean;
  /** 오늘 정리를 끝내 큰 버튼에서 뺀 밀린 기록 정리. 이번 주 카드에 작은 줄 「밀린 기록 N개 · 나중에 해도 돼요」로만 */
  laterOrganize?: { count: number };
}

/** 정리 시간 어림. 기술 하나를 떠올려 적는 데 2~3분. 설계 문구의 「약 5분」은 기술 2개 기준이다. */
export function estimateOrganizeMinutes(techniques: number): number {
  return Math.max(2, Math.round(techniques * 2.5));
}

export function reviewLabel(count: number, isReturn = false): string {
  return `${isReturn ? '가볍게' : '복습'} ${count}장 · 약 ${estimateMinutes(count)}분`;
}

/** 오늘보다 앞선 가장 가까운 수련일(최대 7일 전까지). 없으면 null. */
export function lastTrainingDayBefore(today: DateString, weekdays: number[]): DateString | null {
  if (weekdays.length === 0) return null;
  for (let back = 1; back <= 7; back += 1) {
    const candidate = addDays(today, -back);
    if (weekdays.includes(weekdayOf(candidate))) return candidate;
  }
  return null;
}

export function checkinLabel(date: DateString, today: DateString): string {
  return diffDays(date, today) === 1 ? '어제 다녀왔어요?' : `${weekdayLabel(weekdayOf(date))}요일에 다녀왔어요?`;
}

function organizeAction(input: PrimaryActionInput): PrimaryAction | null {
  if (input.pendingSessions === 0) return null;
  const minutes = estimateOrganizeMinutes(Math.max(1, input.pendingTechniques));
  const target = input.organizeTarget;
  const label =
    target !== undefined ? organizeDockLabel(target, input.dockLabelWidth ?? DOCK_LABEL_WIDTH_375) : `정리하기 · 약 ${minutes}분`;
  return { kind: 'organize', label, minutes };
}

/**
 * 화면 폭 → Dock 주 버튼 글자가 들어갈 폭(헤드리스 실측: 단추 = 화면 − 86, 단추 안 여백 12·12). 글꼴 차이(iOS Apple SD Gothic Neo)를 넉넉히 8
 */
export function dockLabelWidthFor(viewportWidth: number): number {
  return viewportWidth - 118;
}

/** 375 화면에서 Dock 주 버튼 글자 폭 */
export const DOCK_LABEL_WIDTH_375 = dockLabelWidthFor(375);

/**
 * 글자 폭 어림(px, 16px 글자. 헤드리스 실측 한글 13.8, 숫자 7.4, 「 · 」 12.8, 띄어쓰기 4.1을 넉넉히 올림). 말줄임 없이 한 줄에 두려고 쓴다
 */
export function labelWidth(text: string): number {
  let w = 0;
  for (const ch of text.replaceAll(' · ', '\u0000')) {
    if (ch === '\u0000') w += 13;
    else if (ch === ' ') w += 4.5;
    else if (/[0-9/.]/.test(ch)) w += 8.5;
    else w += 15;
  }
  return w;
}

/**
 * Dock 「정리하기」에 어느 날 무엇인지(8차 써 보기 1, PO 결정 1). 들어가는 첫 꼴:
 * 「정리하기 · 오늘 · 어깨로메치기」 → 「정리 · 오늘 · 어깨로메치기」 → 「정리하기 · 오늘」. 기술 이름은 할 일 줄에 다 있다
 */
export function organizeDockLabel(target: { day: string; name: string }, width: number): string {
  const candidates = [
    `정리하기 · ${target.day} · ${target.name}`,
    `정리 · ${target.day} · ${target.name}`,
    `정리하기 · ${target.day}`,
  ];
  return candidates.find((c) => labelWidth(c) <= width) ?? candidates[candidates.length - 1]!;
}

function reviewAction(input: PrimaryActionInput): PrimaryAction | null {
  if (input.dueCards === 0) return null;
  return {
    kind: 'review',
    label: input.planCard === 'only' ? PLAN_REVIEW_LABEL : reviewLabel(input.dueCards, input.isReturnMode),
    count: input.dueCards,
    minutes: estimateMinutes(input.dueCards),
    planCard: input.planCard ?? null,
    ownCards: input.ownCards ?? 0,
  };
}

/**
 * 이번 주 할 일 줄의 복습 설명(스펙 6-4). 계획 카드가 맨 앞이면 그것부터, 내 카드가 있으면 「내 카드 N장부터」
 * (내 카드는 기본 카드보다 앞에 선다, `buildQueue`), 없으면 지금 그대로.
 */
export function reviewDescription(action: Extract<PrimaryAction, { kind: 'review' }>): string {
  const lead =
    action.planCard === 'first'
      ? '대련 목표부터 떠올려요'
      : action.ownCards > 0
        ? `내 카드 ${action.ownCards}장부터`
        : '한 장씩 떠올려 봐요';
  return `약 ${action.minutes}분 · ${lead}`;
}

export function planDock(input: PrimaryActionInput): DockPlan {
  const { today, trainingWeekdays, isRestWeek, sessionDates, checkedDates } = input;
  const organize = organizeAction(input);
  const review = reviewAction(input);
  const chores = [organize, review].filter((a): a is PrimaryAction => a !== null);

  // 「다음 할 일」은 순위 0~2가 Dock을 차지해 정리·복습이 가려질 때만 띄운다(설계 3-4).
  // 순위 3이면 정리 끝에서 복습으로 이어지므로 따로 띄우지 않는다.
  const withOthers = (rank: Rank, primary: PrimaryAction): DockPlan => ({
    rank,
    primary,
    variant: 'primary',
    others:
      rank <= 2
        ? chores.filter((c) => c.kind !== primary.kind && !(primary.kind === 'resume' && c.kind === 'review'))
        : [],
    isAllDone: false,
  });

  // 처음 연 사람: 첫 기록 하나만(스펙 8-4)
  if (input.isFirstUse === true) {
    return {
      rank: 1,
      primary: { kind: 'log', date: today, label: FIRST_LOG_LABEL },
      variant: 'primary',
      others: [],
      isAllDone: false,
    };
  }

  // 순위 0: 하다 만 흐름
  const { resume } = input;
  if (resume !== null && resume.done > 0 && resume.done < resume.total) {
    return withOthers(0, {
      kind: 'resume',
      flow: resume.flow,
      label: `이어서 하기 · 복습 ${resume.done + 1}/${resume.total}`,
    });
  }

  const hasSessionOn = (date: DateString) => sessionDates.includes(date);
  const isTrainingDay = (date: DateString) => trainingWeekdays.includes(weekdayOf(date));

  // 순위 1: 오늘이 수련일이고 아직 기록이 없다
  if (isTrainingDay(today) && !isRestWeek && !hasSessionOn(today)) {
    return withOthers(1, { kind: 'log', date: today, label: '도장 다녀왔어요' });
  }

  // 순위 2: 지난 수련일에 기록이 없고 아직 안 물었다. 그날 이후 기록이 하나라도 있으면 묻지 않는다.
  const last = lastTrainingDayBefore(today, trainingWeekdays);
  const isLastRest = last !== null && (input.restWeeks ?? []).includes(startOfWeek(last));
  if (
    last !== null &&
    !isRestWeek &&
    !input.isReturnMode &&
    !isLastRest &&
    !(input.weekdaysSetOn !== undefined && last < input.weekdaysSetOn) &&
    !checkedDates.includes(last) &&
    !sessionDates.some((date) => date >= last)
  ) {
    return withOthers(2, { kind: 'checkin', date: last, label: checkinLabel(last, today) });
  }

  // 복귀 중: 가볍게 N장이 먼저, 정리는 이번 주 카드의 줄로
  if (input.isReturnMode && review !== null) {
    return { ...withOthers(5, review), others: organize !== null ? [organize] : [] };
  }

  // 순위 3: 정리. 오늘 정리를 끝냈으면 밀린 지난 기록은 큰 버튼으로 권하지 않는다(9차 써 보기 2)
  const isTodayOrganized = hasSessionOn(today) && input.pendingToday === 0;
  if (organize !== null && !isTodayOrganized) return withOthers(3, organize);
  const later = organize !== null && isTodayOrganized ? { laterOrganize: { count: input.pendingSessions } } : {};
  const rest = planRest(input, review);
  return { ...rest, ...later };
}

/** 순위 4~6(정리 뒤). 오늘 정리를 끝내 정리를 건너뛸 때도 같은 길 */
function planRest(input: PrimaryActionInput, review: PrimaryAction | null): DockPlan {
  const { today, isRestWeek } = input;
  const primaryOf = (rank: Rank, primary: PrimaryAction): DockPlan => ({
    rank,
    primary,
    variant: 'primary',
    others: [],
    isAllDone: false,
  });

  // 순위 4: 대련 계획
  if (!input.hasActivePlan && !isRestWeek && !input.isReturnMode && !input.isPlanOffThisWeek) {
    return primaryOf(4, { kind: 'plan', label: PLAN_ACTION_LABEL, minutes: 1 });
  }

  // 순위 5: 복습
  if (review !== null) return primaryOf(5, review);

  // 순위 6: 할 일 없음
  return {
    rank: 6,
    primary:
      input.todaySessionId != null
        ? { kind: 'edit', sessionId: input.todaySessionId, label: EDIT_TODAY_LABEL }
        : { kind: 'log', date: today, label: '도장 다녀왔어요' },
    variant: 'secondary',
    others: [],
    isAllDone: true,
  };
}

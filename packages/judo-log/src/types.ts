/**
 * 기술 분류. 강도관 분류 8종을 그대로 쓴다(judo 사전 앱에서 이어받음).
 * 화면에는 한국어 라벨(`CATEGORY_LABEL`)로만 보인다.
 */
export type TechniqueCategory =
  | 'te-waza'
  | 'koshi-waza'
  | 'ashi-waza'
  | 'ma-sutemi-waza'
  | 'yoko-sutemi-waza'
  | 'osaekomi-waza'
  | 'shime-waza'
  | 'kansetsu-waza';

/** 메치기(서서) / 굳히기(바닥). 분류 8종을 둘로 묶은 것. */
export type TechniqueGroup = '메치기' | '굳히기';

export interface Technique {
  /** 통합 기술 ID. 강도관 로마자 표기를 소문자-하이픈으로 쓴다(judo 사전 앱의 ID 체계). */
  id: string;
  /** 한국어 정식 명칭 (주 표기) */
  ko: string;
  kanji: string;
  /** 일본어 발음의 한글 표기 (보조 표기) */
  jp: string;
  romaji: string;
  english?: string;
  /**
   * 도장에서 실제로 부르는 말. 공식 명칭과 다른 경우가 흔해서
   * (예: 허벅다리걸기 → "허벅다리후리기") 검색이 한쪽만 물면 이탈한다.
   */
  aliases: string[];
  category: TechniqueCategory;
  /** judo 사전 앱의 한 단락 설명. 출처가 같은 앱에서 이미 공개된 문장이다. */
  description?: string;
  /**
   * 한눈에 한 줄(스펙 7-2, 가이드 없는 기술만, 선택). 없으면 `description` 첫 문장을 그대로(끝 어미만 해요체) 쓴다.
   * 첫 문장 끝을 규칙으로 해요체로 못 바꿀 때만 둔다. 첫 문장의 어절을 빼기만 한다(`glance.test.ts`).
   */
  glance?: string;
  /** 강도관 × IJF 「100 Techniques」 재생목록의 영상 ID */
  videoId?: string;
  /** 누르기에서 빠져나오는 법 영상 */
  escapeVideoId?: string;
  /** 입문 단계에서 먼저 배우는 기술 */
  isCore?: boolean;
  /** 현재 시합 규정상 금지 */
  isForbidden?: boolean;
  /**
   * 국내 명칭이 자료마다 다르거나 확인되지 않았을 때의 메모. 화면에 그대로 보인다.
   * 사범님 확인 전까지는 이름을 하나로 확정하지 않는다(HANDOFF 10장).
   */
  nameNote?: string;
  /** 표준 단계. 출처가 확인된 기술만 채운다. 지어내지 않는다. */
  steps: string[];
  mistakes: string[];
}

/**
 * 카드 유형. 유도는 절차 기억이라 단어장식 앞뒤 뒤집기로는 안 되고,
 * 기획서 5장의 네 갈래 + 사용자가 직접 쓴 "내 메모"로 나눈다.
 */
export type CardType = '명칭' | '순서' | '상황' | '심상' | '내 메모' | '사범님 답';

/** 복습 자기평가. 지하철에서 고민하지 않도록 3단계로만 받는다. */
export type Grade = 0 | 1 | 2;

export interface Card {
  id: string;
  /** 소속 기술. 심판 용어·예법처럼 기술에 안 붙는 카드는 비어 있다. */
  techniqueId?: string;
  type: CardType;
  front: string;
  /**
   * 뒷면 본문. '순서' 카드는 기술의 표준 단계를, '심상' 카드는 자기평가만
   * 보여주므로 본문이 없다.
   */
  back?: string;
  /** 간격 단계. INTERVALS 배열의 인덱스(0-based). */
  step: number;
  /** 다음 복습일 'YYYY-MM-DD'. 이 날짜가 오늘 이하일 때만 큐에 들어간다. */
  dueDate: string;
  /** 정리로 새로 생기거나, 정리에서 건너뛰어 당겨진 날 'YYYY-MM-DD'. 그날은 수련 전 앞당김에서 뺀다 */
  organizedAt?: string;
  /** 대련 계획의 심상 카드면 그 계획. 그 계획이 활성인 동안은 step·dueDate를 쓰지 않는다(`plan-cards.ts`) */
  planId?: string;
  /** 활성 계획 카드를 마지막으로 떠올린 날 'YYYY-MM-DD'. 평가가 없어 reviewLog 대신 여기 남긴다 */
  rehearsedAt?: string;
  /** 큐에서 뺀 날 'YYYY-MM-DD'. 바뀐 계획의 카드. 지우지 않는다 */
  archivedAt?: string;
  /** '내 메모' 카드에서, 그 메모를 쓴 날짜 표시용 */
  memoDate?: string;
  /** 콜드 스타트용 기본 제공 카드인지. 서랍 통계에서 내 기록과 구분한다. */
  isSeed?: boolean;
  /** 「내 메모」 카드를 쓴 기록. 기록을 지우면 함께 지운다. 「순서」·「명칭」 카드는 기술당 한 장이라 넣지 않는다 */
  sessionId?: string;
  /** 「사범님 답」 카드의 질문(스펙 14). 질문 문장·답이 바뀌면 이 카드의 front·back도 바꾼다 */
  questionId?: string;
}

export interface Session {
  id: string;
  /** 'YYYY-MM-DD' */
  date: string;
  techniqueIds: string[];
  /**
   * 기술 이름을 몰라 자유 텍스트로 남긴 것. 입문자는 이름을 못 외운 상태라
   * 이게 없으면 기록 자체를 포기한다. 정리 단계에서 기술과 맞춘다.
   */
  unknownNotes: string[];
  /**
   * 정리를 끝낸 날짜 'YYYY-MM-DD'. 세션은 지우지 않고 남겨 두는데,
   * 기술 상세의 '이력' 탭이 이 기록들로 성장을 보여주기 때문이다.
   */
  organizedAt?: string;
  /** 정리에서 「기억 안 나요」로 넘긴 기술. 하나라도 있을 때만 쓴다 */
  skippedTechniqueIds?: string[];
  /** 정리한 기록에 기술을 더해 「정리 전」으로 돌아갔을 때, 이미 정리한 기술. 정리에서 더한 기술만 묻는다 */
  organizedTechniqueIds?: string[];
  /** 빠른 기록에서 「오늘은 대련 안 했어요」를 골랐다(스펙 8-5). 그 수련의 회고는 남기지 않고 목표는 다음 대련으로 넘어간다 */
  noSparring?: true;
  /** 복귀 첫 기록(스펙 4, `isFirstBack`). 정리에서 계획 돌아보기를 건너뛰고, 그 주 복습을 가볍게 한다 */
  isReturn?: true;
}

export interface ReviewLogEntry {
  cardId: string;
  /** 'YYYY-MM-DD' */
  date: string;
  grade: Grade;
}

/** 「다시 봄」 한 번. 간격은 옮기지 않는다(다음은 1일 후 그대로) */
export interface ReviewSeenEntry {
  cardId: string;
  /** 'YYYY-MM-DD' */
  date: string;
}

export interface TechniqueNote {
  /** 사용자가 정리 단계에서 쓴 메모. 그대로 '내 메모' 카드 뒷면이 된다. */
  memo: string;
  /** 'YYYY-MM-DD' */
  date: string;
  /** 이 메모를 쓴 기록. 기록을 지우면 함께 지운다. 예전 메모는 하나로 정해질 때만 불러올 때 잇는다(`linkMemos`) */
  sessionId?: string;
}

export interface Settings {
  /** 수련 요일 (0=일 … 6=토). 비어 있으면 「요일이 매번 달라요」로 본다. */
  trainingWeekdays: number[];
  /**
   * 기술 상세를 열면 영상을 소리 없이 자동 재생할지. 기본 끔: 상세에 들어가자마자 영상이 돌면 놀랐다(S씨 써 보기 7).
   * 「재생」을 눌러야 시작한다. 톱니 시트에서 켜면 기획서 「새 기능 5」(2026-12-06)처럼 바로 재생한다.
   */
  autoplayVideo: boolean;
  /**
   * 수련 요일을 마지막으로 정한(바꾼) 날 'YYYY-MM-DD'(8차 써 보기 5). 그 전 수련일은 「○요일에 다녀왔어요?」로 묻지 않는다.
   * **선택 키**: 없으면(그 전 저장값·백업) 전처럼 묻는다
   */
  weekdaysSetOn?: string;
}

/**
 * 「사범님께 물을 것」 한 줄.
 *
 * 기술 가이드의 질문(`askInstructor`)을 담거나, 대련 계획을 정할 때 함께 담긴다(6라운드, 설계 2-6).
 * 문장은 담을 때 복사해 두므로 가이드 원본이 바뀌어도 사용자가 담은 질문은 그대로다.
 * 「답 들었어요」는 지우지 않고 `answeredAt`만 남긴다. 기획서 지표 「답이 적힌 질문 수」와,
 * 다음 단계에서 답을 적어 사범님 지도(instructor) 출처로 바꾸는 기능의 재료다.
 */
export interface InstructorQuestion {
  id: string;
  /** 어느 기술에 대한 질문인지. 잡기 싸움 질문처럼 기술이 없는 것도 있다. */
  techniqueId?: string;
  text: string;
  /**
   * 문장이 어디서 왔는지.
   * - guide: 가이드 원문 그대로(출처 있음)
   * - template: 가이드에 같은 뜻의 질문이 없어 앱이 쓴 질문 틀. 질문이라 기술 설명이 아니다(HANDOFF 4장)
   * - mine: 사용자가 자기 말로 적은 질문(스펙 12). 고치기·지우기는 이것만
   */
  origin: 'guide' | 'template' | 'mine';
  /** 대련 계획을 정하며 담겼으면 그 계획 */
  planId?: string;
  /** 대련의 어느 순간에 대한 질문인지(계획에서 담긴 것만) */
  moment?: Moment;
  /** 'YYYY-MM-DD' */
  addedAt: string;
  /** 「답 들었어요」를 누른 날 'YYYY-MM-DD'. 있으면 목록에서 빠진다. */
  answeredAt?: string;
  /** 사범님 답(스펙 14). 앞뒤 공백 뺀 1~500자. 있으면 answeredAt도 있다 */
  answer?: string;
  /** 그 답으로 만든 「사범님 답」 카드 */
  answerCardId?: string;
}

// ── 대련 한 장 계획(6라운드, 설계 docs/design-round4-sparring-plan.md 10장) ──

/** 대련의 네 순간. 배열 순서가 곧 사다리다(앞 순간이 되어야 뒤 순간이 의미 있다). */
export type Moment = 'grip' | 'move' | 'chain' | 'defend';
export const MOMENTS: readonly Moment[] = ['grip', 'move', 'chain', 'defend'];

export type GripPresetId = 'grip-sleeve' | 'grip-collar' | 'grip-both';

/**
 * 계획 문장 조각의 출처. 「표준 설명은 지어내지 않는다」를 데이터로 지키는 꼬리표다.
 * guide 외의 것은 사용자 자신의 기록·말·사범님 답이거나, 목표의 크기를 정하는 앱 고정 어휘(preset)다.
 */
export type PartOrigin =
  | { kind: 'guide'; techniqueId: string; field: 'trigger' | 'combination' | 'cue'; index: number; sourceIds: string[] }
  /**
   * 방어 가이드(`docs/content/defense-guides.json`). `techniqueId`는 **상대가** 거는 기술이고, 공통 원칙이면 없다.
   * - isMirrored: 거는 쪽 설명을 뒤집어 읽은 신호. 화면이 「사범님 확인 전」을 단다
   * - isAvoid: 하라는 동작이 아니라 하지 말 것. 화면이 「하지 말 것」을 단다
   */
  | {
      kind: 'defense';
      field: 'cue' | 'trigger' | 'common';
      techniqueId?: string;
      index: number;
      sourceIds: string[];
      isMirrored?: boolean;
      isAvoid?: boolean;
    }
  | { kind: 'preset'; presetId: GripPresetId | 'grip-simple' }
  | { kind: 'record'; sessionIds: string[] }
  | { kind: 'card'; cardId: string }
  | { kind: 'instructor'; questionId: string }
  | { kind: 'mine' };

export interface PlanPart {
  /** 문장에 들어가는 꼴 그대로. 잡기는 단독형(「깃 먼저 잡기」)으로 두고 머리로 쓸 때 연결형으로 바꾼다 */
  text: string;
  origin: PartOrigin;
}

export type PlanKind = 'moment' | 'observe' | 'return';
/** full = 순간 문장, simple = 조건 하나를 뺀 쉬운 꼴, ask = 대응을 몰라 사범님께 묻는 꼴 */
export type PlanShape = 'full' | 'simple' | 'ask';
export type PlanStatus = 'active' | 'graduated' | 'replaced' | 'paused';
export type PlanOrigin = 'first' | 'builder' | 'reflection' | 'next' | 'easier' | 'return' | 'resume';

/** 계획의 내용(문장을 만드는 재료). 계획 만들기 화면이 다루는 초안이기도 하다. */
export interface PlanContent {
  kind: PlanKind;
  /** kind === 'moment'일 때만 */
  moment?: Moment;
  shape?: PlanShape;
  /** grip 순간의 본체. 뒤 순간에서는 `hasGripHead`일 때 문장 머리(연결형)로 붙는다 */
  grip?: PlanPart;
  /** move: 잡기 머리를 붙였는지 */
  hasGripHead?: boolean;
  /** move: 신호 · defend: 알아채는 신호(고르지 않으면 「{기술} 오면」) */
  trigger?: PlanPart;
  /** move: 걸 기술 · chain: 막히는 첫 기술 · defend: 상대가 거는 기술 */
  techniqueId?: string;
  techniqueOrigin?: PartOrigin;
  /** chain: 잇는 기술 */
  followTechniqueId?: string;
  followOrigin?: PartOrigin;
  /** defend: 내 대응 */
  response?: PlanPart;
  /** 힘 줄 곳. 문장에 넣지 않고 카드 둘째 줄과 심상 카드 뒷면에 */
  cue?: PlanPart;
}

export interface SparringPlan extends PlanContent {
  id: string;
  /** 화면에 보이는 문장. 조립 결과이거나 사용자가 고친 것 */
  sentence: string;
  isEdited: boolean;
  /** ISO 시각. 같은 날 만든 계획이 그날 수련에 해당하는지 가르는 데 쓴다(설계 8장) */
  createdAt: string;
  origin: PlanOrigin;
  previousPlanId?: string;
  status: PlanStatus;
  /** 'YYYY-MM-DD' */
  endedAt?: string;
  /** 판정은 이 날짜 이후 PlanCheck만 센다. 복귀 때 옮긴다 */
  windowStart: string;
  /** 제안을 「한 번 더」로 넘긴 날. 그 뒤 새 PlanCheck 전까지 같은 제안을 숨긴다 */
  suggestionDismissedAt?: string;
  /** 심상 카드(U5) */
  cardId?: string;
  questionIds: string[];
}

export type PlanReach =
  | 'tried'
  | 'tried-blocked'
  | 'asked' // 성공
  | 'froze'
  | 'missed'
  | 'blank'
  | 'forgot' // 막힘
  | 'not-asked'
  | 'no-chance'; // 세지 않음

/** 수련 하나에 대한 계획 회고. 대련한 날 하나에 하나(빠른 기록 S4나 회고 RP에서 생긴다, U4). */
export interface PlanCheck {
  id: string;
  planId: string;
  sessionId: string;
  /** 'YYYY-MM-DD', 세션 날짜와 같다 */
  date: string;
  /** 관찰 계획이면 null */
  reach: PlanReach | null;
  /** 「어디서 하얘졌어요?」. 비면 모름 또는 안 고름 */
  blankMoments: Moment[];
  /** 마지막으로 고친 곳 */
  editedIn: 'quick-log' | 'reflection';
}

/**
 * 「어제 다녀왔어요?」에 대한 답. 한 수련일에 한 번만 묻기 위해 남긴다(설계 3-4 순위 2).
 * 「못 갔어요」도 남기는 이유: 1단계의 「최근 8주 중 N주」와 복귀 모드가 이 값을 쓴다.
 */
export interface Checkin {
  /** 물어본 수련일 'YYYY-MM-DD' */
  date: string;
  answer: 'went' | 'missed';
}

/** 복습 도중 앱을 껐을 때 그 자리부터 이어가기 위한 진행 상태 */
export interface ReviewProgress {
  /** 오늘 큐에 올랐던 카드 순서 */
  queue: string[];
  index: number;
  /** 'YYYY-MM-DD' — 날짜가 바뀌면 큐를 새로 만든다. */
  date: string;
  /**
   * 「다시 볼래요」로 이 복습 끝에 한 번 더 넣은 카드(스펙 8-6). 한 복습에서 한 장은 한 번만 다시 나온다.
   * **선택 키**: 없으면 아직 다시 넣은 카드가 없다.
   */
  repeated?: string[];
}

/** 정리에서 기술 하나에 한 답. memo가 null이면 「기억 안 나요」로 건너뛴 것 */
export interface OrganizeEntry {
  techniqueId: string;
  memo: string | null;
}

/**
 * 정리 도중 앱을 껐을 때 쓰던 기술과 글자부터 이어가기 위한 초안. 정리는 늘 가장 오래된 기록부터 하나씩이라 하나면 된다.
 * 몇 번째인지가 아니라 ID로 묶는다: 기록의 기술이 바뀌어도 메모가 다른 기술에 붙지 않는다.
 */
export interface OrganizeDraft {
  sessionId: string;
  /** 지금 쓰던 기술과 쓰던 글 그대로 */
  techniqueId: string;
  memo: string;
  /** 「다음 기술」·「기억 안 나요」로 넘긴 앞 기술 */
  done: OrganizeEntry[];
  /** 이름 맞추기를 「모르겠어요, 넘어갈게요」로 넘겼으면 true. 다시 열어도 또 묻지 않는다 */
  isMatchSkipped?: boolean;
  /** 건너뛴 다음 기술에 글을 쓰다가 「되돌리기」를 눌렀을 때 그 글. 그 기술로 다시 가면 이어진다 */
  held?: { techniqueId: string; memo: string };
  /**
   * 쓰다가 「이 기술은 건너뛰기」로 넘긴 기술의 글(스펙 8-5). 정리가 끝나도 이 기록의 초안으로 남아
   * 「건너뛴 기술 적기」로 돌아오면 그대로 있다. 선택 키
   */
  kept?: Record<string, string>;
}

/**
 * 스키마 버전. `questions`·`settings.autoplayVideo`·`plans`·`planChecks`·`planOffWeeks`·`organizeDraft`·`restWeeks`와
 * 선택 키 `AppState.recentViews`·`AppState.firstLogDate`·`AppState.reviewSeen`·`AppState.parkedDrafts`·`Settings.weekdaysSetOn`·`ReviewProgress.repeated`·`Session.noSparring`·`Session.skippedTechniqueIds`·`Session.isReturn`·`Session.organizedTechniqueIds`·`Card.sessionId`·`TechniqueNote.sessionId`·`Card.organizedAt`·`Card.planId`·`Card.rehearsedAt`·`Card.archivedAt`은 v2에 **더한 키**라
 * 버전을 올리지 않았다(설계서 10-2는 v3을 제안했지만 이 규칙을 따랐다. HANDOFF 9장).
 * 키 단위 복구(`reconcile`)가 없는 키를 기본값으로 채우므로 예전 v2 저장값·백업이 그대로 읽힌다.
 * 키의 뜻이나 모양을 바꿀 때만 올리고 `migrate.ts`에 이전 함수를 더한다.
 */
export const SCHEMA_VERSION = 2;

export interface AppState {
  schemaVersion: typeof SCHEMA_VERSION;
  cards: Card[];
  sessions: Session[];
  notes: Record<string, TechniqueNote[]>;
  reps: Record<string, number>;
  reviewLog: ReviewLogEntry[];
  settings: Settings;
  reviewProgress: ReviewProgress | null;
  checkins: Checkin[];
  questions: InstructorQuestion[];
  /** 대련 계획. 활성은 늘 0개 또는 1개(`selectActivePlan`). 끝난 계획도 지우지 않는다 */
  plans: SparringPlan[];
  planChecks: PlanCheck[];
  /** 「이번 주는 계획 없이」를 고른 주의 월요일 'YYYY-MM-DD' */
  planOffWeeks: string[];
  /** 쉬는 주의 월요일 'YYYY-MM-DD'(스펙 4). 리듬에서 빼고, 그 주에는 수련일 앞당김·다녀왔어요 질문·계획 권유를 하지 않는다 */
  restWeeks: string[];
  /** 하던 정리. 끝내면 null */
  organizeDraft: OrganizeDraft | null;
  /**
   * 다른 기록을 정리하느라 밀려난 초안(8차 써 보기 후속). 지난 기록을 쓰다 나가 오늘 기록을 먼저 정리해도 쓰던 글이 사라지지 않게
   * 기록마다 하나씩 남겨 둔다. 그 기록을 다시 정리하면 이어진다(`draftFor`). **선택 키**: 없으면 밀려난 초안 없음
   */
  parkedDrafts?: OrganizeDraft[];
  /**
   * 상세를 연 기술 ID, 최근이 앞(스펙 7-1, 최대 6). **선택 키**: 이 키가 없던 저장값·백업은 「본 기술 없음」으로 읽는다.
   * 기록과 상관없이 쌓인다. 「모든 데이터 지우기」가 지운다.
   */
  recentViews?: string[];
  /**
   * 기록이 하나도 없을 때 처음 기록을 저장한 날 'YYYY-MM-DD'(스펙 8-4). **선택 키**: 없으면(그 전 저장값·백업) 첫 주 단계를 거치지 않은
   * 기존 사용자로 읽는다. 기본 카드는 이 날 다음 날부터 복습에 나오고, 정리한 기록이 생기기 전까지 계획 카드를 감춘다(`lib/first-week.ts`).
   */
  firstLogDate?: string;
  /**
   * 「다시 볼래요」로 끝에 다시 나온 장을 「봤어요」로 넘긴 것(스펙 8-6, Z씨 결정). 평가가 아니라서 `reviewLog`에 넣지 않는다:
   * 통계·연속 기록·큐 판정(모두 `reviewLog`를 센다)이 두 번 세지 않게. **선택 키**: 없으면 아직 다시 본 장이 없다.
   */
  reviewSeen?: ReviewSeenEntry[];
}

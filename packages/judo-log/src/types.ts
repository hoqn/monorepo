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
export type CardType = '명칭' | '순서' | '상황' | '심상' | '내 메모';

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
  /** '내 메모' 카드에서, 그 메모를 쓴 날짜 표시용 */
  memoDate?: string;
  /** 콜드 스타트용 기본 제공 카드인지. 서랍 통계에서 내 기록과 구분한다. */
  isSeed?: boolean;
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
}

export interface ReviewLogEntry {
  cardId: string;
  /** 'YYYY-MM-DD' */
  date: string;
  grade: Grade;
}

export interface TechniqueNote {
  /** 사용자가 정리 단계에서 쓴 메모. 그대로 '내 메모' 카드 뒷면이 된다. */
  memo: string;
  /** 'YYYY-MM-DD' */
  date: string;
}

export interface Settings {
  /** 수련 요일 (0=일 … 6=토). 비어 있으면 「요일이 매번 달라요」로 본다. */
  trainingWeekdays: number[];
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
}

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
}

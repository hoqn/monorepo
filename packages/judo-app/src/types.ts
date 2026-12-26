/**
 * 유도 기술 도감 도메인 타입.
 * 기록·복습·주간 계획 같은 웹앱 전용 타입을 걷어내고 순수 기술/영상 탐색 모델만 유지한다.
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

export type TechniqueGroup = '메치기' | '굳히기';

export interface Technique {
  id: string;
  ko: string;
  kanji: string;
  jp: string;
  romaji: string;
  english?: string;
  aliases: string[];
  category: TechniqueCategory;
  description?: string;
  glance?: string;
  videoId?: string;
  escapeVideoId?: string;
  isCore?: boolean;
  isForbidden?: boolean;
  nameNote?: string;
  steps: string[];
  mistakes: string[];
}

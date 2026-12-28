import { byId, groupOf } from '@/data/techniques';
import { FUNDAMENTALS } from '@/data/fundamentals';

/**
 * 「기록」: 그날 도장에 갔는지와, 배운 기술·기초 태그만 남긴다.
 * 메모·연속 기록·알림은 두지 않는다. 날짜를 누르고 태그를 누르면 끝.
 */
export interface TrainingLog {
  /** 로컬 기준 'YYYY-MM-DD' */
  date: string;
  /** 중복 없는 유효 기술 id, 최대 MAX_LOG_TECHNIQUES개 */
  techniqueIds: string[];
  /** 유효한 기초 id ('ukemi' | 'reiho' | 'basic-movements') */
  fundamentalIds: string[];
  updatedAt: number;
}

export const MAX_LOG_TECHNIQUES = 12;
export const MAX_STORED_LOGS = 1000;

/** 기록 화면에서 쓰는 기초 짧은 이름 */
export const FUNDAMENTAL_SHORT_LABEL: Readonly<Record<string, string>> = {
  ukemi: '낙법',
  reiho: '예법',
  'basic-movements': '움직임',
};

const FUNDAMENTAL_IDS = new Set(FUNDAMENTALS.map((f) => f.id));
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;
const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 로컬 연·월·일로 키를 만든다 (toISOString의 UTC 밀림 없음). */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateKey(key: string): { year: number; month: number; day: number } | null {
  const m = DATE_KEY_RE.exec(key);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1) return null;
  if (day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** 'YYYY-MM-DD' 형식이면서 실제로 있는 날짜인지 (2026-02-30은 거부). */
export function isValidDateKey(key: string): boolean {
  return typeof key === 'string' && parseDateKey(key) !== null;
}

/** month는 1..12 */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** '12월 28일 (월)' */
export function formatDateHeading(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  const weekday = new Date(parsed.year, parsed.month - 1, parsed.day).getDay();
  return `${parsed.month}월 ${parsed.day}일 (${WEEKDAY_KO[weekday]})`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** 유효한 기술 id만, 중복 없이, 최대 MAX_LOG_TECHNIQUES개 */
export function sanitizeLogTechniqueIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!id || out.includes(id) || !byId(id)) continue;
    out.push(id);
    if (out.length >= MAX_LOG_TECHNIQUES) break;
  }
  return out;
}

/** 유효한 기초 id만, 중복 없이 */
export function sanitizeLogFundamentalIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!id || out.includes(id) || !FUNDAMENTAL_IDS.has(id)) continue;
    out.push(id);
  }
  return out;
}

/** 가장 최근 날짜부터 MAX_STORED_LOGS개만 남긴다. */
function capNewest(logs: Record<string, TrainingLog>): Record<string, TrainingLog> {
  const keys = Object.keys(logs);
  if (keys.length <= MAX_STORED_LOGS) return logs;
  const keep = keys.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)).slice(0, MAX_STORED_LOGS);
  const out: Record<string, TrainingLog> = {};
  for (const key of keep) out[key] = logs[key];
  return out;
}

/**
 * 저장된 기록을 검증한다. 키가 날짜가 아니거나 `__proto__` 같은 위험한 키는 버리고,
 * 기술은 중복 제거·12개 제한, 기초는 유효한 id만 남긴다. `trainingLogs`가 없던 이전 JSON은 `{}`.
 */
export function sanitizeTrainingLogs(raw: unknown): Record<string, TrainingLog> {
  if (!isPlainRecord(raw)) return {};
  const out: Record<string, TrainingLog> = {};
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_KEYS.has(key) || !isValidDateKey(key)) continue;
    const item = raw[key];
    if (!isPlainRecord(item)) continue;
    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt >= 0
        ? item.updatedAt
        : 0;
    out[key] = {
      date: key,
      techniqueIds: sanitizeLogTechniqueIds(item.techniqueIds),
      fundamentalIds: sanitizeLogFundamentalIds(item.fundamentalIds),
      updatedAt,
    };
  }
  return capNewest(out);
}

export type MonthCell = { dateKey: string; day: number } | null;

/** 일요일 시작 7열 달력. 앞뒤 빈칸(null)으로 주 단위를 채운다. month는 1..12 */
export function buildMonthGrid(year: number, month: number): MonthCell[] {
  const leading = new Date(year, month - 1, 1).getDay();
  const total = daysInMonth(year, month);
  const cells: MonthCell[] = [];
  for (let i = 0; i < leading; i++) cells.push(null);
  for (let day = 1; day <= total; day++) {
    cells.push({ dateKey: `${year}-${pad2(month)}-${pad2(day)}`, day });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export interface DayDotKind {
  hasThrow: boolean;
  hasGrapple: boolean;
  hasNeutral: boolean;
}

/** 달력 점: 메치기 · 굳히기 · 둘 다, 기술 없이 출석·기초만이면 중립 점 하나 */
export function dayDotKind(log: TrainingLog | undefined): DayDotKind {
  if (!log) return { hasThrow: false, hasGrapple: false, hasNeutral: false };
  let hasThrow = false;
  let hasGrapple = false;
  for (const id of log.techniqueIds) {
    const t = byId(id);
    if (!t) continue;
    if (groupOf(t.category) === '메치기') hasThrow = true;
    else hasGrapple = true;
  }
  return { hasThrow, hasGrapple, hasNeutral: !hasThrow && !hasGrapple };
}

export interface MonthSummary {
  visitCount: number;
  topTechniques: Array<{ techniqueId: string; count: number }>;
  topFundamentals: Array<{ fundamentalId: string; count: number }>;
}

function rank<K extends string>(
  tally: Map<string, { count: number; last: string }>,
  key: K,
): Array<Record<K, string> & { count: number }> {
  return [...tally.entries()]
    .sort((a, b) => b[1].count - a[1].count || (a[1].last < b[1].last ? 1 : a[1].last > b[1].last ? -1 : 0))
    .map(([id, { count }]) => ({ [key]: id, count }) as Record<K, string> & { count: number });
}

/** 한 달 요약: 출석 횟수와 자주 배운 기술·기초 (횟수 많은 순, 같으면 최근 순) */
export function monthSummary(
  logs: Record<string, TrainingLog>,
  year: number,
  month: number,
): MonthSummary {
  const prefix = `${year}-${pad2(month)}-`;
  let visitCount = 0;
  const techTally = new Map<string, { count: number; last: string }>();
  const fundTally = new Map<string, { count: number; last: string }>();
  const bump = (map: Map<string, { count: number; last: string }>, id: string, date: string) => {
    const prev = map.get(id);
    if (prev) {
      prev.count += 1;
      if (date > prev.last) prev.last = date;
    } else {
      map.set(id, { count: 1, last: date });
    }
  };
  for (const key of Object.keys(logs)) {
    if (!key.startsWith(prefix)) continue;
    const log = logs[key];
    visitCount += 1;
    for (const id of log.techniqueIds) bump(techTally, id, key);
    for (const id of log.fundamentalIds) bump(fundTally, id, key);
  }
  return {
    visitCount,
    topTechniques: rank(techTally, 'techniqueId'),
    topFundamentals: rank(fundTally, 'fundamentalId'),
  };
}

/** 기록 변경 연산. 저장소 복원 전(콜드 스타트)에 받은 연산을 기록했다가 복원 후 다시 적용한다. */
export type TrainingLogOp =
  | { type: 'upsert'; date: string; techniqueIds: string[]; fundamentalIds: string[]; at: number }
  | { type: 'delete'; date: string };

/** 그날 기록을 넣거나 바꾼다. 날짜가 틀리면 그대로 돌려준다. */
export function upsertTrainingLogOp(
  logs: Record<string, TrainingLog>,
  date: string,
  techniqueIds: string[],
  fundamentalIds: string[] = [],
  at: number = Date.now(),
): Record<string, TrainingLog> {
  if (!isValidDateKey(date)) return logs;
  const next: Record<string, TrainingLog> = {
    ...logs,
    [date]: {
      date,
      techniqueIds: sanitizeLogTechniqueIds(techniqueIds),
      fundamentalIds: sanitizeLogFundamentalIds(fundamentalIds),
      updatedAt: at,
    },
  };
  return capNewest(next);
}

/** 그날 기록을 지운다. 없으면 그대로 돌려준다. */
export function deleteTrainingLogOp(
  logs: Record<string, TrainingLog>,
  date: string,
): Record<string, TrainingLog> {
  if (!Object.prototype.hasOwnProperty.call(logs, date)) return logs;
  const next = { ...logs };
  delete next[date];
  return next;
}

export function applyTrainingLogOp(
  logs: Record<string, TrainingLog>,
  op: TrainingLogOp,
): Record<string, TrainingLog> {
  return op.type === 'upsert'
    ? upsertTrainingLogOp(logs, op.date, op.techniqueIds, op.fundamentalIds, op.at)
    : deleteTrainingLogOp(logs, op.date);
}

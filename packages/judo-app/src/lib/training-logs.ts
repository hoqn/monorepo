import { CATEGORY_ORDER } from '@/data/categories';
import { CATEGORY_LABEL, TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { FUNDAMENTALS } from '@/data/fundamentals';
import type { TechniqueCategory, TechniqueGroup } from '@/types';

/**
 * 「기록」: 그날 도장에 갔는지와, 배운 기술·기초 태그, 선택으로 한 줄 메모만 남긴다.
 * 연속 기록·알림은 두지 않는다. 날짜를 누르고 태그를 누르면 끝.
 */
export interface TrainingLog {
  /** 로컬 기준 'YYYY-MM-DD' */
  date: string;
  /** 중복 없는 유효 기술 id, 최대 MAX_LOG_TECHNIQUES개 */
  techniqueIds: string[];
  /** 유효한 기초 id ('ukemi' | 'reiho' | 'basic-movements') */
  fundamentalIds: string[];
  /** 그날 한 줄 메모. 비면 속성 자체를 두지 않는다. */
  note?: string;
  updatedAt: number;
}

export const MAX_LOG_TECHNIQUES = 12;
export const MAX_DAY_NOTE_LENGTH = 120;

/** 한 줄 메모: 줄바꿈·연속 공백을 한 칸으로, 앞뒤 공백 제거, 최대 120자(코드 포인트). */
export function normalizeDayNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  const chars = Array.from(collapsed);
  return chars.length <= MAX_DAY_NOTE_LENGTH
    ? collapsed
    : chars.slice(0, MAX_DAY_NOTE_LENGTH).join('').trim();
}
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
    const note = normalizeDayNote(item.note);
    out[key] = {
      date: key,
      techniqueIds: sanitizeLogTechniqueIds(item.techniqueIds),
      fundamentalIds: sanitizeLogFundamentalIds(item.fundamentalIds),
      ...(note ? { note } : {}),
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
  | {
      type: 'upsert';
      date: string;
      techniqueIds: string[];
      fundamentalIds: string[];
      at: number;
      note?: string;
    }
  | { type: 'delete'; date: string };

/** 그날 기록을 넣거나 바꾼다. 날짜가 틀리면 그대로 돌려준다. */
export function upsertTrainingLogOp(
  logs: Record<string, TrainingLog>,
  date: string,
  techniqueIds: string[],
  fundamentalIds: string[] = [],
  at: number = Date.now(),
  note?: string,
): Record<string, TrainingLog> {
  if (!isValidDateKey(date)) return logs;
  const cleanNote = normalizeDayNote(note);
  const next: Record<string, TrainingLog> = {
    ...logs,
    [date]: {
      date,
      techniqueIds: sanitizeLogTechniqueIds(techniqueIds),
      fundamentalIds: sanitizeLogFundamentalIds(fundamentalIds),
      ...(cleanNote ? { note: cleanNote } : {}),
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
    ? upsertTrainingLogOp(logs, op.date, op.techniqueIds, op.fundamentalIds, op.at, op.note)
    : deleteTrainingLogOp(logs, op.date);
}

// ── v6.0: 도감 ↔ 기록 연결, 최근 12주 ────────────────────────────────

export interface TechniqueLogStats {
  count: number;
  lastDate: string | null;
  /** 최근 날짜부터 */
  dates: string[];
}

/** 한 기술이 기록된 날짜들 (최근 순), 횟수, 마지막 날 */
export function techniqueLogStats(
  logs: Record<string, TrainingLog>,
  techniqueId: string,
): TechniqueLogStats {
  const dates: string[] = [];
  for (const key of Object.keys(logs)) {
    if (!isValidDateKey(key)) continue;
    const log = logs[key];
    if (log && Array.isArray(log.techniqueIds) && log.techniqueIds.includes(techniqueId)) {
      dates.push(key);
    }
  }
  dates.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  return { count: dates.length, lastDate: dates[0] ?? null, dates };
}

export type ToggleTechniqueStatus = 'added' | 'removed' | 'full' | 'invalid';

/**
 * 그날 기록에 기술 하나를 넣거나 뺀다. 마지막 기술을 빼도 출석 기록은 남긴다.
 * 그날 한 줄 메모는 그대로 둔다.
 * 이미 MAX_LOG_TECHNIQUES개면 'full'로 그대로 돌려준다.
 */
export function toggleTechniqueInDateLogOp(
  logs: Record<string, TrainingLog>,
  dateKey: string,
  techniqueId: string,
  at: number = Date.now(),
): { logs: Record<string, TrainingLog>; status: ToggleTechniqueStatus } {
  if (!isValidDateKey(dateKey) || !byId(techniqueId)) return { logs, status: 'invalid' };
  const existing = Object.prototype.hasOwnProperty.call(logs, dateKey) ? logs[dateKey] : undefined;
  if (!existing) {
    return { logs: upsertTrainingLogOp(logs, dateKey, [techniqueId], [], at), status: 'added' };
  }
  if (existing.techniqueIds.includes(techniqueId)) {
    const nextIds = existing.techniqueIds.filter((id) => id !== techniqueId);
    return {
      logs: upsertTrainingLogOp(logs, dateKey, nextIds, existing.fundamentalIds, at, existing.note),
      status: 'removed',
    };
  }
  if (existing.techniqueIds.length >= MAX_LOG_TECHNIQUES) return { logs, status: 'full' };
  return {
    logs: upsertTrainingLogOp(
      logs,
      dateKey,
      [...existing.techniqueIds, techniqueId],
      existing.fundamentalIds,
      at,
      existing.note,
    ),
    status: 'added',
  };
}

/** '2026-12-28' → '12/28' */
export function formatShortMonthDay(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${parsed.month}/${parsed.day}`;
}

export interface HeatmapCell {
  dateKey: string;
  isToday: boolean;
  isFuture: boolean;
  visited: boolean;
  /** 0 = 미출석, 1 = 출석/1~2태그, 2 = 3+태그 */
  intensity: 0 | 1 | 2;
  kind: 'none' | 'throw' | 'grapple' | 'both' | 'neutral';
}

export interface RollingWeeksGrid {
  /** weeks개 열, 각 열은 일..토 7칸 */
  columns: HeatmapCell[][];
  visitCount: number;
  throwTagCount: number;
  grappleTagCount: number;
  fundamentalTagCount: number;
  totalAllTimeVisits: number;
}

/**
 * 오늘이 든 주의 토요일로 끝나는 최근 N주 격자 (열 = 주, 행 = 일..토).
 * 날짜는 로컬 연·월·일 생성자로만 더해 서머타임에도 하루가 밀리지 않는다.
 */
export function buildRollingWeeksGrid(
  logs: Record<string, TrainingLog>,
  today: Date,
  weeks = 12,
): RollingWeeksGrid {
  const todayKey = toDateKey(today);
  const y = today.getFullYear();
  const m = today.getMonth();
  const startDay = today.getDate() - today.getDay() - (weeks - 1) * 7;
  const columns: HeatmapCell[][] = [];
  let visitCount = 0;
  let throwTagCount = 0;
  let grappleTagCount = 0;
  let fundamentalTagCount = 0;

  for (let w = 0; w < weeks; w++) {
    const column: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const dateKey = toDateKey(new Date(y, m, startDay + w * 7 + d));
      const isFuture = dateKey > todayKey;
      const log =
        !isFuture && Object.prototype.hasOwnProperty.call(logs, dateKey) ? logs[dateKey] : undefined;
      let kind: HeatmapCell['kind'] = 'none';
      let intensity: HeatmapCell['intensity'] = 0;
      if (log) {
        visitCount += 1;
        let throws = 0;
        let grapples = 0;
        for (const id of log.techniqueIds) {
          const t = byId(id);
          if (!t) continue;
          if (groupOf(t.category) === '메치기') throws += 1;
          else grapples += 1;
        }
        throwTagCount += throws;
        grappleTagCount += grapples;
        fundamentalTagCount += log.fundamentalIds.length;
        kind = throws > 0 && grapples > 0 ? 'both' : throws > 0 ? 'throw' : grapples > 0 ? 'grapple' : 'neutral';
        const tags = log.techniqueIds.length + log.fundamentalIds.length;
        intensity = tags >= 3 ? 2 : 1;
      }
      column.push({
        dateKey,
        isToday: dateKey === todayKey,
        isFuture,
        visited: Boolean(log),
        intensity,
        kind,
      });
    }
    columns.push(column);
  }

  return {
    columns,
    visitCount,
    throwTagCount,
    grappleTagCount,
    fundamentalTagCount,
    totalAllTimeVisits: Object.keys(logs).length,
  };
}

/** 그 달에 기록된 가장 최근 날짜. 없으면 null. month는 1..12 */
export function latestLoggedDateInMonth(
  logs: Record<string, TrainingLog>,
  year: number,
  month: number,
): string | null {
  const prefix = `${year}-${pad2(month)}-`;
  let latest: string | null = null;
  for (const key of Object.keys(logs)) {
    if (!key.startsWith(prefix) || !isValidDateKey(key)) continue;
    if (latest === null || key > latest) latest = key;
  }
  return latest;
}

const learnedCountCache = new WeakMap<Record<string, TrainingLog>, Map<string, number>>();

/**
 * 기술마다 배운 날 수. 목록의 「N번 배움」용으로, 같은 기록 객체에는 한 번만 센다.
 */
export function learnedCounts(logs: Record<string, TrainingLog>): Map<string, number> {
  const cached = learnedCountCache.get(logs);
  if (cached) return cached;
  const counts = new Map<string, number>();
  for (const key of Object.keys(logs)) {
    if (!isValidDateKey(key)) continue;
    const log = logs[key];
    if (!log || !Array.isArray(log.techniqueIds)) continue;
    for (const id of new Set(log.techniqueIds)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  learnedCountCache.set(logs, counts);
  return counts;
}

// ── v8: 수련 통계 ─────────────────────────────────────────────────────

/** 날짜 키가 맞고 모양이 온전한 기록만 돈다. */
function forEachValidLog(
  logs: Record<string, TrainingLog>,
  visit: (key: string, log: TrainingLog) => void,
): void {
  for (const key of Object.keys(logs)) {
    if (!isValidDateKey(key)) continue;
    const log = logs[key];
    if (!log || !Array.isArray(log.techniqueIds)) continue;
    visit(key, log);
  }
}

export interface CategoryCoverageRow {
  slug: TechniqueCategory;
  label: string;
  group: TechniqueGroup;
  /** 한 번이라도 기록한 기술 수 (금지 기술 제외) */
  learned: number;
  /** 분류의 기술 수 (금지 기술 제외) */
  total: number;
}

/** 분류마다 배운 기술 수 / 전체 기술 수. 시합 금지 기술(다리얽어꺾기)은 양쪽에서 뺀다. */
export function categoryCoverage(logs: Record<string, TrainingLog>): CategoryCoverageRow[] {
  const learnedIds = new Set<string>();
  forEachValidLog(logs, (_key, log) => {
    for (const id of log.techniqueIds) learnedIds.add(id);
  });
  return CATEGORY_ORDER.map((slug) => {
    const pool = TECHNIQUES.filter((t) => t.category === slug && !t.isForbidden);
    const learned = pool.filter((t) => learnedIds.has(t.id)).length;
    return {
      slug,
      label: CATEGORY_LABEL[slug],
      group: groupOf(slug),
      learned: Math.min(learned, pool.length),
      total: pool.length,
    };
  });
}

export interface OverallTrainingStats {
  totalVisits: number;
  practicedTechniqueCount: number;
  practicableTechniqueTotal: number;
  throwTagCount: number;
  grappleTagCount: number;
  fundamentalTagCount: number;
  /** 최근 12주 주 평균 출석 (소수 첫째 자리) */
  rolling12wWeeklyAvg: number;
  /** 전체 기간 자주 배운 기술 (횟수 많은 순, 같으면 최근 순) */
  topTechniques: Array<{ techniqueId: string; count: number; lastDate: string }>;
}

/** 전체 기간 수련 통계 */
export function overallTrainingStats(
  logs: Record<string, TrainingLog>,
  today: Date,
): OverallTrainingStats {
  let totalVisits = 0;
  let throwTagCount = 0;
  let grappleTagCount = 0;
  let fundamentalTagCount = 0;
  const tally = new Map<string, { count: number; last: string }>();
  forEachValidLog(logs, (key, log) => {
    totalVisits += 1;
    for (const id of new Set(log.techniqueIds)) {
      const t = byId(id);
      if (!t) continue;
      if (groupOf(t.category) === '메치기') throwTagCount += 1;
      else grappleTagCount += 1;
      const prev = tally.get(id);
      if (prev) {
        prev.count += 1;
        if (key > prev.last) prev.last = key;
      } else {
        tally.set(id, { count: 1, last: key });
      }
    }
    if (Array.isArray(log.fundamentalIds)) {
      fundamentalTagCount += log.fundamentalIds.filter((id) => FUNDAMENTAL_IDS.has(id)).length;
    }
  });
  let practicedTechniqueCount = 0;
  for (const id of tally.keys()) if (!byId(id)?.isForbidden) practicedTechniqueCount += 1;
  const visits12w = buildRollingWeeksGrid(logs, today, 12).visitCount;
  return {
    totalVisits,
    practicedTechniqueCount,
    practicableTechniqueTotal: TECHNIQUES.filter((t) => !t.isForbidden).length,
    throwTagCount,
    grappleTagCount,
    fundamentalTagCount,
    rolling12wWeeklyAvg: Math.round((visits12w / 12) * 10) / 10,
    topTechniques: [...tally.entries()]
      .sort(
        (a, b) =>
          b[1].count - a[1].count ||
          (a[1].last < b[1].last ? 1 : a[1].last > b[1].last ? -1 : 0) ||
          (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
      )
      .map(([techniqueId, { count, last }]) => ({ techniqueId, count, lastDate: last })),
  };
}

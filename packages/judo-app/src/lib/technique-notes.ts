import { byId } from '@/data/techniques';

/**
 * 기술별 내 메모: 한 줄 집중 포인트와 짧은 수련 메모. 기기 안에만 저장한다.
 * 둘 다 비면 메모가 없는 것으로 보고 키째 지운다.
 */
export interface TechniqueNote {
  focus: string;
  memo: string;
  updatedAt: number;
}

export const MAX_NOTE_FOCUS_LENGTH = 40;
export const MAX_NOTE_MEMO_LENGTH = 300;
/** 기술 수(49)만큼. 그 이상은 가장 최근에 고친 것부터 남긴다. */
export const MAX_STORED_NOTES = 49;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isValidTechniqueId(id: unknown): id is string {
  return typeof id === 'string' && !FORBIDDEN_KEYS.has(id) && byId(id) !== undefined;
}

function sliceCodePoints(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : chars.slice(0, max).join('');
}

/** 집중 포인트: 줄바꿈·연속 공백을 한 칸으로, 앞뒤 공백 제거, 최대 40자(코드 포인트). */
export function normalizeFocus(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return sliceCodePoints(raw.replace(/\s+/g, ' ').trim(), MAX_NOTE_FOCUS_LENGTH).trim();
}

/**
 * 수련 메모: 줄바꿈은 \n으로 맞추고, 줄마다 앞뒤 공백을 지우고, 빈 줄은 최대 한 줄,
 * 전체 앞뒤 공백 제거, 최대 300자(코드 포인트).
 */
export function normalizeMemo(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[^\S\n]+/g, ' ').trim());
  const joined = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return sliceCodePoints(joined, MAX_NOTE_MEMO_LENGTH).trim();
}

function sanitizeTimestamp(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : 0;
}

function compareNewest(
  a: [string, TechniqueNote],
  b: [string, TechniqueNote],
): number {
  return b[1].updatedAt - a[1].updatedAt || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
}

function capNewest(notes: Record<string, TechniqueNote>): Record<string, TechniqueNote> {
  const entries = Object.entries(notes);
  if (entries.length <= MAX_STORED_NOTES) return notes;
  const out: Record<string, TechniqueNote> = {};
  for (const [id, note] of entries.sort(compareNewest).slice(0, MAX_STORED_NOTES)) out[id] = note;
  return out;
}

/**
 * 저장된 메모를 검증한다. 객체가 아니거나 위험한 키·없는 기술 id는 버리고,
 * 글은 다듬고, 둘 다 빈 항목은 지운다. `techniqueNotes`가 없던 이전 JSON은 `{}`.
 */
export function sanitizeTechniqueNotes(raw: unknown): Record<string, TechniqueNote> {
  if (!isPlainRecord(raw)) return {};
  const out: Record<string, TechniqueNote> = {};
  for (const key of Object.keys(raw)) {
    if (!isValidTechniqueId(key)) continue;
    const item = raw[key];
    if (!isPlainRecord(item)) continue;
    const focus = normalizeFocus(item.focus);
    const memo = normalizeMemo(item.memo);
    if (!focus && !memo) continue;
    out[key] = { focus, memo, updatedAt: sanitizeTimestamp(item.updatedAt) };
  }
  return capNewest(out);
}

/** 메모 변경 연산. 저장소 복원 전에 받은 연산을 기록했다가 복원 후 다시 적용한다. */
export type TechniqueNoteOp =
  | { type: 'upsert'; techniqueId: string; focus: string; memo: string; at: number }
  | { type: 'delete'; techniqueId: string };

/** 메모를 넣거나 바꾼다. 둘 다 비면 지운다. 없는 기술 id면 그대로 돌려준다. */
export function upsertTechniqueNoteOp(
  notes: Record<string, TechniqueNote>,
  techniqueId: string,
  focus: string,
  memo: string,
  at: number = Date.now(),
): Record<string, TechniqueNote> {
  if (!isValidTechniqueId(techniqueId)) return notes;
  const nextFocus = normalizeFocus(focus);
  const nextMemo = normalizeMemo(memo);
  if (!nextFocus && !nextMemo) return deleteTechniqueNoteOp(notes, techniqueId);
  return capNewest({
    ...notes,
    [techniqueId]: { focus: nextFocus, memo: nextMemo, updatedAt: at },
  });
}

/** 메모를 지운다. 없으면 그대로 돌려준다. */
export function deleteTechniqueNoteOp(
  notes: Record<string, TechniqueNote>,
  techniqueId: string,
): Record<string, TechniqueNote> {
  if (!Object.prototype.hasOwnProperty.call(notes, techniqueId)) return notes;
  const next = { ...notes };
  delete next[techniqueId];
  return next;
}

export function applyTechniqueNoteOp(
  notes: Record<string, TechniqueNote>,
  op: TechniqueNoteOp,
): Record<string, TechniqueNote> {
  return op.type === 'upsert'
    ? upsertTechniqueNoteOp(notes, op.techniqueId, op.focus, op.memo, op.at)
    : deleteTechniqueNoteOp(notes, op.techniqueId);
}

/** 있는 기술의 메모만, 최근에 고친 순 (같으면 id 순). */
export function sortedTechniqueNotes(
  notes: Record<string, TechniqueNote>,
): Array<{ techniqueId: string; note: TechniqueNote }> {
  return Object.entries(notes)
    .filter(([id]) => isValidTechniqueId(id))
    .sort(compareNewest)
    .map(([techniqueId, note]) => ({ techniqueId, note }));
}

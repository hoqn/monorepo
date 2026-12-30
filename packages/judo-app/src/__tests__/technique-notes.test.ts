import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '@/data/techniques';
import {
  MAX_NOTE_FOCUS_LENGTH,
  MAX_NOTE_MEMO_LENGTH,
  MAX_STORED_NOTES,
  applyTechniqueNoteOp,
  deleteTechniqueNoteOp,
  normalizeFocus,
  normalizeMemo,
  sanitizeTechniqueNotes,
  sortedTechniqueNotes,
  upsertTechniqueNoteOp,
  type TechniqueNote,
} from '@/lib/technique-notes';

const note = (focus: string, memo: string, updatedAt = 1): TechniqueNote => ({ focus, memo, updatedAt });

describe('normalizeFocus', () => {
  it('collapses whitespace and newlines into a single line', () => {
    expect(normalizeFocus('  소매   먼저\n\n당기기\t ')).toBe('소매 먼저 당기기');
    expect(normalizeFocus('\r\n  ')).toBe('');
  });

  it('rejects non-strings', () => {
    expect(normalizeFocus(undefined)).toBe('');
    expect(normalizeFocus(42)).toBe('');
    expect(normalizeFocus({})).toBe('');
  });

  it('caps at MAX_NOTE_FOCUS_LENGTH code points without splitting emoji', () => {
    const out = normalizeFocus('🥋'.repeat(MAX_NOTE_FOCUS_LENGTH + 5));
    expect(Array.from(out)).toHaveLength(MAX_NOTE_FOCUS_LENGTH);
    expect(out).toBe('🥋'.repeat(MAX_NOTE_FOCUS_LENGTH));
    expect(Array.from(normalizeFocus('가'.repeat(100)))).toHaveLength(40);
  });
});

describe('normalizeMemo', () => {
  it('normalizes CRLF / CR to LF and keeps single blank lines', () => {
    expect(normalizeMemo('첫 줄\r\n둘째 줄\r셋째 줄')).toBe('첫 줄\n둘째 줄\n셋째 줄');
    expect(normalizeMemo('위\n\n\n\n\n아래')).toBe('위\n\n아래');
    expect(normalizeMemo('위\n\n아래')).toBe('위\n\n아래');
  });

  it('trims each line and the outer whitespace, and treats space-only lines as blank', () => {
    expect(normalizeMemo('\n\n   무릎을   굽힌다   \n   \n\n  허리 \n\n')).toBe('무릎을 굽힌다\n\n허리');
    expect(normalizeMemo('   \n \n ')).toBe('');
  });

  it('rejects non-strings', () => {
    expect(normalizeMemo(null)).toBe('');
    expect(normalizeMemo(['a'])).toBe('');
  });

  it('caps at MAX_NOTE_MEMO_LENGTH code points (Korean and emoji)', () => {
    expect(Array.from(normalizeMemo('업'.repeat(500)))).toHaveLength(MAX_NOTE_MEMO_LENGTH);
    const emoji = normalizeMemo('👍'.repeat(400));
    expect(Array.from(emoji)).toHaveLength(MAX_NOTE_MEMO_LENGTH);
    expect(emoji.endsWith('👍')).toBe(true);
  });
});

describe('sanitizeTechniqueNotes', () => {
  it('returns {} for non-objects', () => {
    expect(sanitizeTechniqueNotes(undefined)).toEqual({});
    expect(sanitizeTechniqueNotes(null)).toEqual({});
    expect(sanitizeTechniqueNotes([note('a', 'b')])).toEqual({});
    expect(sanitizeTechniqueNotes('x')).toEqual({});
  });

  it('drops prototype keys, unknown ids, broken entries and empty notes', () => {
    const raw = JSON.parse(
      JSON.stringify({
        'seoi-nage': { focus: ' 소매 ', memo: ' 무릎 \r\n\r\n\r\n 허리 ', updatedAt: 5 },
        'ghost-waza': { focus: 'x', memo: 'y', updatedAt: 1 },
        constructor: { focus: 'x', memo: 'y', updatedAt: 1 },
        prototype: { focus: 'x', memo: 'y', updatedAt: 1 },
        'uchi-mata': { focus: '  ', memo: '\n', updatedAt: 1 },
        'o-soto-gari': 'broken',
        'tai-otoshi': { focus: '체중 이동', updatedAt: Number.NaN },
      }).replace('"constructor"', '"__proto__"'),
    );
    const out = sanitizeTechniqueNotes(raw);
    expect(Object.keys(out).sort()).toEqual(['seoi-nage', 'tai-otoshi']);
    expect(out['seoi-nage']).toEqual({ focus: '소매', memo: '무릎\n\n허리', updatedAt: 5 });
    expect(out['tai-otoshi']).toEqual({ focus: '체중 이동', memo: '', updatedAt: 0 });
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
  });

  it('validates updatedAt', () => {
    const out = sanitizeTechniqueNotes({
      'seoi-nage': { focus: 'a', memo: '', updatedAt: -3 },
      'uchi-mata': { focus: 'a', memo: '', updatedAt: Infinity },
      'o-soto-gari': { focus: 'a', memo: '', updatedAt: '5' },
      'tai-otoshi': { focus: 'a', memo: '', updatedAt: 9 },
    });
    expect(out['seoi-nage'].updatedAt).toBe(0);
    expect(out['uchi-mata'].updatedAt).toBe(0);
    expect(out['o-soto-gari'].updatedAt).toBe(0);
    expect(out['tai-otoshi'].updatedAt).toBe(9);
  });

  it('caps to the newest MAX_STORED_NOTES entries', () => {
    expect(TECHNIQUES.length).toBe(MAX_STORED_NOTES);
    const raw: Record<string, TechniqueNote> = {};
    TECHNIQUES.forEach((t, i) => {
      raw[t.id] = note(`f${i}`, '', i + 1);
    });
    expect(Object.keys(sanitizeTechniqueNotes(raw))).toHaveLength(MAX_STORED_NOTES);
  });
});

describe('note ops', () => {
  it('upsertTechniqueNoteOp normalizes and stores', () => {
    const next = upsertTechniqueNoteOp({}, 'seoi-nage', '  소매  먼저 ', ' 무릎 ', 10);
    expect(next).toEqual({ 'seoi-nage': { focus: '소매 먼저', memo: '무릎', updatedAt: 10 } });
  });

  it('upsertTechniqueNoteOp ignores unknown or dangerous ids', () => {
    const base = { 'seoi-nage': note('a', 'b') };
    expect(upsertTechniqueNoteOp(base, 'ghost-waza', 'x', 'y')).toBe(base);
    expect(upsertTechniqueNoteOp(base, '__proto__', 'x', 'y')).toBe(base);
  });

  it('upsertTechniqueNoteOp with both empty deletes an existing note', () => {
    const base = { 'seoi-nage': note('a', 'b'), 'uchi-mata': note('c', '') };
    const next = upsertTechniqueNoteOp(base, 'seoi-nage', '  ', '\n\n', 5);
    expect(next).toEqual({ 'uchi-mata': note('c', '') });
    expect(base).toHaveProperty('seoi-nage');
    // nothing to delete: same reference
    expect(upsertTechniqueNoteOp(next, 'seoi-nage', '', '')).toBe(next);
  });

  it('upsertTechniqueNoteOp keeps the newest MAX_STORED_NOTES', () => {
    let notes: Record<string, TechniqueNote> = {};
    TECHNIQUES.forEach((t, i) => {
      notes = upsertTechniqueNoteOp(notes, t.id, `f${i}`, '', i + 1);
    });
    expect(Object.keys(notes)).toHaveLength(MAX_STORED_NOTES);
  });

  it('deleteTechniqueNoteOp returns the same reference when absent', () => {
    const base = { 'seoi-nage': note('a', 'b') };
    expect(deleteTechniqueNoteOp(base, 'uchi-mata')).toBe(base);
    expect(deleteTechniqueNoteOp(base, 'seoi-nage')).toEqual({});
  });

  it('applyTechniqueNoteOp replays a mixed queue', () => {
    const out = [
      { type: 'upsert' as const, techniqueId: 'seoi-nage', focus: 'a', memo: '', at: 1 },
      { type: 'upsert' as const, techniqueId: 'uchi-mata', focus: '', memo: 'b', at: 2 },
      { type: 'delete' as const, techniqueId: 'seoi-nage' },
      { type: 'upsert' as const, techniqueId: 'uchi-mata', focus: 'c', memo: 'b', at: 3 },
    ].reduce(applyTechniqueNoteOp, {} as Record<string, TechniqueNote>);
    expect(out).toEqual({ 'uchi-mata': { focus: 'c', memo: 'b', updatedAt: 3 } });
  });
});

describe('sortedTechniqueNotes', () => {
  it('sorts newest first, breaks ties by id, and skips unknown ids', () => {
    const sorted = sortedTechniqueNotes({
      'uchi-mata': note('a', '', 5),
      'seoi-nage': note('b', '', 9),
      'o-soto-gari': note('c', '', 5),
      'ghost-waza': note('d', '', 99),
    });
    expect(sorted.map((s) => s.techniqueId)).toEqual(['seoi-nage', 'o-soto-gari', 'uchi-mata']);
    expect(sorted[0].note.focus).toBe('b');
  });

  it('returns [] for no notes', () => {
    expect(sortedTechniqueNotes({})).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { STARTER_COMBO_SETS } from '@/data/starter-sets';
import { byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import {
  DRILL_PRESETS,
  createPracticeState,
  formatClock,
  pausePractice,
  phaseProgress,
  presetById,
  skipPracticeNext,
  skipPracticePrev,
  startPractice,
  tickPractice,
  totalDrillSeconds,
  type DrillPreset,
  type PracticeState,
} from '@/lib/practice-timer';

/** a → b 연결이 가이드 combinations에 (어느 쪽 가이드에서든) 실려 있는가 */
function hasVerifiedEdge(from: string, to: string): boolean {
  const fromGuide = guideFor(from);
  const toGuide = guideFor(to);
  return (
    (fromGuide?.combinations.some((c) => c.direction === 'to' && c.toTechniqueId === to) ?? false) ||
    (toGuide?.combinations.some((c) => c.direction === 'from' && c.toTechniqueId === from) ?? false)
  );
}

describe('STARTER_COMBO_SETS (지어내지 않는다)', () => {
  it('has 4 sets with unique ids and names', () => {
    expect(STARTER_COMBO_SETS).toHaveLength(4);
    expect(new Set(STARTER_COMBO_SETS.map((s) => s.id)).size).toBe(4);
    expect(new Set(STARTER_COMBO_SETS.map((s) => s.name)).size).toBe(4);
  });

  it.each(STARTER_COMBO_SETS.map((s) => [s.name, s] as const))(
    '%s: non-empty copy, 3+ unique real technique ids, no em-dashes',
    (_name, set) => {
      expect(set.name.trim().length).toBeGreaterThan(0);
      expect(set.subtitle.trim().length).toBeGreaterThan(0);
      expect(set.name.length).toBeLessThanOrEqual(24);
      expect(`${set.name}${set.subtitle}`).not.toMatch(/[—–]/);
      expect(set.techniqueIds.length).toBeGreaterThanOrEqual(3);
      expect(new Set(set.techniqueIds).size).toBe(set.techniqueIds.length);
      for (const id of set.techniqueIds) {
        expect(byId(id), `${id} must exist in techniques.ts`).toBeDefined();
        expect(byId(id)?.isForbidden).not.toBe(true);
      }
    },
  );

  it('backs every set with its declared basis from verified data', () => {
    for (const set of STARTER_COMBO_SETS) {
      const ids = set.techniqueIds;
      if (set.basis === 'core') {
        for (const id of ids) expect(byId(id)?.isCore, `${set.name}: ${id} isCore`).toBe(true);
      } else if (set.basis === 'hub') {
        const [hub, ...rest] = ids;
        for (const id of rest) {
          expect(hasVerifiedEdge(hub as string, id), `${set.name}: ${hub} → ${id}`).toBe(true);
        }
      } else {
        for (let i = 0; i < ids.length - 1; i += 1) {
          const a = ids[i] as string;
          const b = ids[i + 1] as string;
          expect(hasVerifiedEdge(a, b), `${set.name}: ${a} → ${b}`).toBe(true);
        }
      }
    }
  });

  it('keeps subtitles consistent with the data they describe', () => {
    const koshiAshi = STARTER_COMBO_SETS.find((s) => s.id === 'starter-koshi-ashi');
    const cats = koshiAshi?.techniqueIds.map((id) => byId(id)?.category) ?? [];
    expect(cats.filter((c) => c === 'koshi-waza')).toHaveLength(2);
    expect(cats.filter((c) => c === 'ashi-waza')).toHaveLength(2);

    const osae = STARTER_COMBO_SETS.find((s) => s.id === 'starter-osaekomi-chain');
    expect(osae?.techniqueIds.every((id) => byId(id)?.category === 'osaekomi-waza')).toBe(true);
  });
});

const LIGHT = DRILL_PRESETS[0] as DrillPreset;
const UCHIKOMI = DRILL_PRESETS[1] as DrillPreset;

function runSeconds(
  state: PracticeState,
  seconds: number,
  total: number,
  preset: DrillPreset,
): { state: PracticeState; events: string[] } {
  const events: string[] = [];
  let s = state;
  for (let i = 0; i < seconds; i += 1) {
    const r = tickPractice(s, total, preset);
    s = r.next;
    if (r.event) events.push(r.event);
  }
  return { state: s, events };
}

describe('practice-timer presets', () => {
  it('exposes the three drill paces', () => {
    expect(DRILL_PRESETS.map((p) => [p.id, p.label, p.workSec, p.restSec])).toEqual([
      ['light', '가볍게', 30, 10],
      ['uchikomi', '우치코미', 60, 15],
      ['focus', '집중', 90, 20],
    ]);
    expect(presetById('focus').workSec).toBe(90);
    expect(presetById('nope').id).toBe('uchikomi');
    expect(presetById(undefined).id).toBe('uchikomi');
  });

  it('createPracticeState starts ready, paused, at the first technique', () => {
    expect(createPracticeState(UCHIKOMI)).toEqual({
      phase: 'ready',
      index: 0,
      remainingSec: 60,
      running: false,
      elapsedSec: 0,
    });
  });

  it('totalDrillSeconds skips the trailing rest', () => {
    expect(totalDrillSeconds(3, LIGHT)).toBe(3 * 30 + 2 * 10);
    expect(totalDrillSeconds(1, LIGHT)).toBe(30);
    expect(totalDrillSeconds(0, LIGHT)).toBe(0);
  });
});

describe('tickPractice', () => {
  it('does nothing while ready or paused', () => {
    const ready = createPracticeState(LIGHT);
    expect(tickPractice(ready, 3, LIGHT).next).toBe(ready);
    const paused = pausePractice(startPractice(ready));
    expect(tickPractice(paused, 3, LIGHT).next).toBe(paused);
  });

  it('runs work → rest → next work → … → done with events', () => {
    let s = startPractice(createPracticeState(LIGHT));
    expect(s).toMatchObject({ phase: 'work', running: true, remainingSec: 30 });

    let r = runSeconds(s, 29, 3, LIGHT);
    expect(r.state).toMatchObject({ phase: 'work', index: 0, remainingSec: 1 });
    expect(r.events).toEqual([]);

    let t = tickPractice(r.state, 3, LIGHT);
    expect(t.event).toBe('phase-rest');
    expect(t.next).toMatchObject({ phase: 'rest', index: 0, remainingSec: 10, running: true, elapsedSec: 30 });

    r = runSeconds(t.next, 9, 3, LIGHT);
    t = tickPractice(r.state, 3, LIGHT);
    expect(t.event).toBe('phase-work');
    expect(t.next).toMatchObject({ phase: 'work', index: 1, remainingSec: 30 });

    s = t.next;
    r = runSeconds(s, 30 + 10 + 30, 3, LIGHT);
    expect(r.events).toEqual(['phase-rest', 'phase-work', 'finished']);
    expect(r.state).toEqual({ phase: 'done', index: 2, remainingSec: 0, running: false, elapsedSec: 110 });

    // 끝난 뒤에는 더 흐르지 않는다
    expect(tickPractice(r.state, 3, LIGHT).next).toBe(r.state);
  });

  it('finishes a 1-technique set straight from work without a rest', () => {
    const s = startPractice(createPracticeState(UCHIKOMI));
    const r = runSeconds(s, 60, 1, UCHIKOMI);
    expect(r.events).toEqual(['finished']);
    expect(r.state.phase).toBe('done');
  });

  it('whole drill takes exactly totalDrillSeconds ticks', () => {
    const s = startPractice(createPracticeState(LIGHT));
    const r = runSeconds(s, totalDrillSeconds(4, LIGHT), 4, LIGHT);
    expect(r.state.phase).toBe('done');
    expect(r.events.filter((e) => e === 'finished')).toHaveLength(1);
    const early = runSeconds(s, totalDrillSeconds(4, LIGHT) - 1, 4, LIGHT);
    expect(early.state.phase).toBe('work');
  });
});

describe('skipPracticeNext / skipPracticePrev', () => {
  it('next jumps to the following technique work, and finishes on the last', () => {
    const ready = createPracticeState(LIGHT);
    expect(skipPracticeNext(ready, 3, LIGHT)).toEqual({
      phase: 'work',
      index: 1,
      remainingSec: 30,
      running: true,
      elapsedSec: 0,
    });

    const paused: PracticeState = { phase: 'work', index: 0, remainingSec: 12, running: false, elapsedSec: 0 };
    expect(skipPracticeNext(paused, 3, LIGHT)).toMatchObject({ index: 1, running: false, elapsedSec: 0 });

    const resting: PracticeState = { phase: 'rest', index: 1, remainingSec: 4, running: true, elapsedSec: 0 };
    expect(skipPracticeNext(resting, 3, LIGHT)).toMatchObject({ phase: 'work', index: 2, remainingSec: 30 });

    const last: PracticeState = { phase: 'work', index: 2, remainingSec: 20, running: true, elapsedSec: 0 };
    expect(skipPracticeNext(last, 3, LIGHT)).toEqual({ phase: 'done', index: 2, remainingSec: 0, running: false, elapsedSec: 0 });

    const done = skipPracticeNext(last, 3, LIGHT);
    expect(skipPracticeNext(done, 3, LIGHT)).toBe(done);
  });

  it('prev restarts the current technique once it is underway, else steps back', () => {
    const underway: PracticeState = { phase: 'work', index: 2, remainingSec: 20, running: true, elapsedSec: 0 };
    expect(skipPracticePrev(underway, LIGHT)).toMatchObject({ phase: 'work', index: 2, remainingSec: 30 });

    const justStarted: PracticeState = { phase: 'work', index: 2, remainingSec: 29, running: true, elapsedSec: 0 };
    expect(skipPracticePrev(justStarted, LIGHT)).toMatchObject({ index: 1, remainingSec: 30, running: true, elapsedSec: 0 });

    const first: PracticeState = { phase: 'work', index: 0, remainingSec: 30, running: true, elapsedSec: 0 };
    expect(skipPracticePrev(first, LIGHT)).toMatchObject({ index: 0, remainingSec: 30 });

    const resting: PracticeState = { phase: 'rest', index: 1, remainingSec: 5, running: true, elapsedSec: 0 };
    expect(skipPracticePrev(resting, LIGHT)).toMatchObject({ phase: 'work', index: 1, remainingSec: 30 });

    const ready = createPracticeState(LIGHT);
    expect(skipPracticePrev(ready, LIGHT)).toBe(ready);

    const done: PracticeState = { phase: 'done', index: 2, remainingSec: 0, running: false, elapsedSec: 0 };
    expect(skipPracticePrev(done, LIGHT)).toEqual({ phase: 'work', index: 2, remainingSec: 30, running: false, elapsedSec: 0 });
  });
});

describe('phaseProgress & formatClock', () => {
  it('reports per-phase progress', () => {
    expect(phaseProgress(createPracticeState(LIGHT), LIGHT)).toBe(0);
    expect(phaseProgress({ phase: 'work', index: 0, remainingSec: 15, running: true, elapsedSec: 0 }, LIGHT)).toBe(0.5);
    expect(phaseProgress({ phase: 'rest', index: 0, remainingSec: 5, running: true, elapsedSec: 0 }, LIGHT)).toBe(0.5);
    expect(phaseProgress({ phase: 'done', index: 0, remainingSec: 0, running: false, elapsedSec: 0 }, LIGHT)).toBe(1);
  });

  it('formats MM:SS', () => {
    expect(formatClock(60)).toBe('01:00');
    expect(formatClock(15)).toBe('00:15');
    expect(formatClock(90)).toBe('01:30');
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(-3)).toBe('00:00');
    expect(formatClock(9.7)).toBe('00:09');
    expect(formatClock(Number.NaN)).toBe('00:00');
    expect(formatClock(3600)).toBe('60:00');
  });
});

describe('elapsedSec tracks actual practiced time', () => {
  it('counts every ticked work and rest second, and equals the plan on a full run', () => {
    const s = startPractice(createPracticeState(LIGHT));
    const r = runSeconds(s, totalDrillSeconds(4, LIGHT), 4, LIGHT);
    expect(r.state.phase).toBe('done');
    expect(r.state.elapsedSec).toBe(totalDrillSeconds(4, LIGHT));
    // 끝난 뒤 tick은 더 세지 않는다
    expect(tickPractice(r.state, 4, LIGHT).next.elapsedSec).toBe(r.state.elapsedSec);
  });

  it('does not count paused or ready time', () => {
    const ready = createPracticeState(LIGHT);
    expect(tickPractice(ready, 3, LIGHT).next.elapsedSec).toBe(0);
    const running = runSeconds(startPractice(ready), 5, 3, LIGHT).state;
    expect(running.elapsedSec).toBe(5);
    const paused = pausePractice(running);
    expect(tickPractice(paused, 3, LIGHT).next.elapsedSec).toBe(5);
  });

  it('keeps only actual seconds when techniques are skipped', () => {
    let s = runSeconds(startPractice(createPracticeState(LIGHT)), 12, 4, LIGHT).state;
    s = skipPracticeNext(s, 4, LIGHT);
    s = skipPracticeNext(s, 4, LIGHT);
    s = skipPracticeNext(s, 4, LIGHT);
    expect(s.phase).toBe('work');
    s = runSeconds(s, 60, 4, LIGHT).state;
    expect(s.phase).toBe('done');
    expect(s.elapsedSec).toBe(12 + 30);
    expect(s.elapsedSec).toBeLessThan(totalDrillSeconds(4, LIGHT));
  });

  it('stays 0 when every technique is skipped right away', () => {
    let s = createPracticeState(LIGHT);
    for (let i = 0; i < 4; i += 1) s = skipPracticeNext(s, 4, LIGHT);
    expect(s.phase).toBe('done');
    expect(s.elapsedSec).toBe(0);
  });

  it('keeps elapsedSec when reopening the last technique from done', () => {
    const done = runSeconds(startPractice(createPracticeState(LIGHT)), totalDrillSeconds(2, LIGHT), 2, LIGHT).state;
    expect(skipPracticePrev(done, LIGHT).elapsedSec).toBe(done.elapsedSec);
  });
});

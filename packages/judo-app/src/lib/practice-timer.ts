/**
 * 「연습 타이머」 순수 상태 기계. 화면·타이머·햅틱과 떨어져 있어 단위 테스트로 전부 확인한다.
 *
 * 흐름: ready → work(0) → rest → work(1) → … → work(last) → done.
 * 마지막 기술 뒤에는 휴식 없이 바로 끝난다. 기록·연속 일수는 남기지 않는다.
 */

export interface DrillPreset {
  id: 'light' | 'uchikomi' | 'focus';
  label: string;
  workSec: number;
  restSec: number;
}

export type PracticePhase = 'ready' | 'work' | 'rest' | 'done';

export interface PracticeState {
  phase: PracticePhase;
  /** 지금(휴식이면 방금 끝낸) 기술의 순서 (0..total-1) */
  index: number;
  remainingSec: number;
  running: boolean;
  /** 실제로 흐른 연습·휴식 초(1초 흐름마다 1씩). 건너뛴 시간은 세지 않는다 */
  elapsedSec: number;
}

export type PracticeEvent = 'phase-rest' | 'phase-work' | 'finished';

export const DRILL_PRESETS: readonly DrillPreset[] = [
  { id: 'light', label: '가볍게', workSec: 30, restSec: 10 },
  { id: 'uchikomi', label: '우치코미', workSec: 60, restSec: 15 },
  { id: 'focus', label: '집중', workSec: 90, restSec: 20 },
];

export const DEFAULT_DRILL_PRESET: DrillPreset = DRILL_PRESETS[1] as DrillPreset;

/** 이전 버튼: 연습을 이만큼(초) 넘게 했으면 앞 기술 대신 지금 기술을 처음부터 */
export const PREV_RESTART_THRESHOLD_SEC = 3;

export function presetById(id: string | undefined): DrillPreset {
  return DRILL_PRESETS.find((p) => p.id === id) ?? DEFAULT_DRILL_PRESET;
}

export function createPracticeState(preset: DrillPreset): PracticeState {
  return { phase: 'ready', index: 0, remainingSec: preset.workSec, running: false, elapsedSec: 0 };
}

function doneState(totalCount: number, elapsedSec: number): PracticeState {
  return {
    phase: 'done',
    index: Math.max(0, totalCount - 1),
    remainingSec: 0,
    running: false,
    elapsedSec,
  };
}

/** 시작(ready)·재개(일시정지) */
export function startPractice(state: PracticeState): PracticeState {
  if (state.phase === 'done') return state;
  return { ...state, phase: state.phase === 'ready' ? 'work' : state.phase, running: true };
}

export function pausePractice(state: PracticeState): PracticeState {
  return state.running ? { ...state, running: false } : state;
}

/** 1초 흐름. 멈췄거나 시작 전·끝난 뒤에는 그대로 둔다 */
export function tickPractice(
  state: PracticeState,
  totalCount: number,
  preset: DrillPreset,
): { next: PracticeState; event?: PracticeEvent } {
  if (!state.running || (state.phase !== 'work' && state.phase !== 'rest')) {
    return { next: state };
  }
  if (totalCount <= 0) return { next: doneState(0, state.elapsedSec), event: 'finished' };

  const elapsedSec = state.elapsedSec + 1;
  const remainingSec = state.remainingSec - 1;
  if (remainingSec > 0) return { next: { ...state, remainingSec, elapsedSec } };

  if (state.phase === 'work') {
    if (state.index >= totalCount - 1) {
      return { next: doneState(totalCount, elapsedSec), event: 'finished' };
    }
    return {
      next: { ...state, phase: 'rest', remainingSec: preset.restSec, elapsedSec },
      event: 'phase-rest',
    };
  }

  return {
    next: {
      ...state,
      phase: 'work',
      index: state.index + 1,
      remainingSec: preset.workSec,
      elapsedSec,
    },
    event: 'phase-work',
  };
}

/** 다음 기술 연습으로 바로. 마지막이면 끝 */
export function skipPracticeNext(
  state: PracticeState,
  totalCount: number,
  preset: DrillPreset,
): PracticeState {
  if (state.phase === 'done') return state;
  if (state.index >= totalCount - 1) return doneState(totalCount, state.elapsedSec);
  return {
    phase: 'work',
    index: state.index + 1,
    remainingSec: preset.workSec,
    running: state.phase === 'ready' ? true : state.running,
    elapsedSec: state.elapsedSec,
  };
}

/**
 * 이전: 휴식 중이면 방금 기술을 다시, 연습을 몇 초 넘게 했으면 지금 기술을 처음부터,
 * 아니면 앞 기술로. 끝난 뒤면 마지막 기술을 멈춘 채로 다시 연다.
 */
export function skipPracticePrev(state: PracticeState, preset: DrillPreset): PracticeState {
  if (state.phase === 'ready') return state;
  if (state.phase === 'done') {
    return {
      phase: 'work',
      index: state.index,
      remainingSec: preset.workSec,
      running: false,
      elapsedSec: state.elapsedSec,
    };
  }
  if (state.phase === 'rest') {
    return { ...state, phase: 'work', remainingSec: preset.workSec };
  }
  const elapsed = preset.workSec - state.remainingSec;
  const index = elapsed > PREV_RESTART_THRESHOLD_SEC ? state.index : Math.max(0, state.index - 1);
  return { ...state, index, remainingSec: preset.workSec };
}

/** 지금 단계 진행률 0..1 (연습·휴식 각각) */
export function phaseProgress(state: PracticeState, preset: DrillPreset): number {
  if (state.phase === 'done') return 1;
  if (state.phase === 'ready') return 0;
  const total = state.phase === 'work' ? preset.workSec : preset.restSec;
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, (total - state.remainingSec) / total));
}

/** 기술 수만큼 걸리는 전체 시간(초). 마지막 기술 뒤 휴식은 없다 */
export function totalDrillSeconds(totalCount: number, preset: DrillPreset): number {
  if (totalCount <= 0) return 0;
  return totalCount * preset.workSec + (totalCount - 1) * preset.restSec;
}

/** MM:SS (음수·소수는 0·내림) */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

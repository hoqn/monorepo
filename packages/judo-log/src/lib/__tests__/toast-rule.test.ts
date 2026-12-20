import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NOTICE_MS, UNDO_MS, closesOnFlowEntry, closesOnRouteChange, entersFlow, showsNoticeGoingTo, toastDuration, type ToastKind } from '../toast-rule';
import { FLOW_ROUTES, SHEET_ROUTES, type Route } from '../router';

type Name = Route['name'];
const DESTINATIONS: Name[] = ['week', 'tech', 'tech-detail', 'basics', 'glossary'];
const SHEETS = [...SHEET_ROUTES];
const FLOWS = [...FLOW_ROUTES];

describe('흐름에 들어가는 이동', () => {
  it('목적지·시트에서 정리·복습·계획으로 가면 들어간 것이다', () => {
    for (const prev of [...DESTINATIONS, ...SHEETS]) {
      for (const next of FLOWS) expect(entersFlow(prev, next), `${prev} → ${next}`).toBe(true);
    }
  });

  it('흐름 안에서 옮기거나 흐름 밖으로 나가는 것은 들어간 것이 아니다', () => {
    for (const prev of FLOWS) {
      for (const next of [...FLOWS, ...DESTINATIONS, ...SHEETS]) expect(entersFlow(prev, next), `${prev} → ${next}`).toBe(false);
    }
    for (const prev of [...DESTINATIONS, ...SHEETS]) {
      for (const next of [...DESTINATIONS, ...SHEETS]) expect(entersFlow(prev, next), `${prev} → ${next}`).toBe(false);
    }
  });

  it('처음 연 주소가 흐름이면 들어간 것이다', () => {
    expect(entersFlow(null, 'review')).toBe(true);
    expect(entersFlow(null, 'week')).toBe(false);
  });
});

describe('토스트 종류별로 닫기', () => {
  it('알림과 기록 「되돌리기」는 닫고, 물을 것 「되돌리기」는 그대로 둔다', () => {
    const closes: Record<ToastKind, boolean> = { notice: true, 'record-undo': true, 'question-undo': false };
    for (const [kind, want] of Object.entries(closes) as Array<[ToastKind, boolean]>) {
      expect(closesOnFlowEntry(kind), kind).toBe(want);
    }
  });

  it('재현: 빠른 기록에서 저장(시트 → 이번 주) 뒤 바로 「정리하기」면 저장 알림을 닫는다', () => {
    expect(closesOnRouteChange('notice', 'log', 'week')).toBe(false);
    expect(closesOnRouteChange('notice', 'week', 'organize')).toBe(true);
  });

  it('시트를 열고 닫거나 기술 화면으로 가는 것으로는 닫지 않는다', () => {
    expect(closesOnRouteChange('notice', 'week', 'settings')).toBe(false);
    expect(closesOnRouteChange('notice', 'week', 'tech-detail')).toBe(false);
    expect(closesOnRouteChange('record-undo', 'log-edit', 'week')).toBe(false);
  });

  it('흐름을 나와 목적지로 오면서 띄운 알림(계획 저장)은 닫지 않는다', () => {
    expect(closesOnRouteChange('notice', 'plan', 'week')).toBe(false);
  });
});

describe('옮기면서 띄우는 알림', () => {
  it('흐름으로 가는 이동이면 띄우지 않는다(정리 끝 → 바로 복습의 계획 알림)', () => {
    for (const next of FLOWS) expect(showsNoticeGoingTo(next), next).toBe(false);
  });

  it('목적지로 나가면 띄운다(정리 끝 → 이번 주, 계획 만들기 → 이번 주)', () => {
    for (const next of DESTINATIONS) expect(showsNoticeGoingTo(next), next).toBe(true);
  });

  it('흐름 안 이동은 닫는 규칙이 다루지 않으니 띄우는 쪽에서 막아야 한다', () => {
    expect(closesOnRouteChange('notice', 'organize', 'review')).toBe(false);
    expect(showsNoticeGoingTo('review')).toBe(false);
  });
});

describe('토스트는 한 곳에서만 띄운다', () => {
  // `useToast`를 다른 화면에서 직접 부르면 흐름에 들어갈 때 닫히지 않는다. App의 `notify`를 받아 쓸 것.
  it('useToast를 부르는 파일은 App.tsx 하나다', () => {
    const root = join(__dirname, '..', '..');
    const files = ['App.tsx', ...readdirSync(join(root, 'screens')).map((f) => join('screens', f)), ...readdirSync(join(root, 'components')).map((f) => join('components', f))];
    const callers = files.filter((f) => /useToast\(/.test(readFileSync(join(root, f), 'utf8')));
    expect(callers).toEqual(['App.tsx']);
  });
});

describe('알림이 떠 있는 시간(7차 써 보기 1)', () => {
  it('알리기만 하는 것은 3초, 되돌리기가 있는 종류는 모두 8초(PR #54)', () => {
    expect(NOTICE_MS).toBe(3000);
    expect(UNDO_MS).toBe(8000);
    expect(toastDuration('notice')).toBe(3000);
    expect(toastDuration('record-undo')).toBe(8000);
    expect(toastDuration('question-undo')).toBe(8000);
  });

  // 답 지우기만 5초로 덮어 써서 답을 잃었다. 시간은 종류가 정하고 부르는 쪽은 정하지 않는다
  it('화면 코드는 autoHideDuration을 따로 주지 않는다(App의 notify가 종류로 정한다)', () => {
    const root = join(__dirname, '..', '..');
    const files = ['App.tsx', ...readdirSync(join(root, 'screens')).map((f) => join('screens', f))];
    const uses = files.flatMap((f) =>
      readFileSync(join(root, f), 'utf8')
        .split('\n')
        .filter((line) => /autoHideDuration/.test(line))
        .map((line) => `${f}: ${line.trim()}`),
    );
    expect(uses).toEqual(['App.tsx: autoHideDuration: toastDuration(kind),']);
  });

  it('되돌리기 알림은 종류를 notice로 띄우지 않는다(「되돌리기」가 든 notify 호출은 종류를 준다)', () => {
    const app = readFileSync(join(__dirname, '..', '..', 'App.tsx'), 'utf8');
    const calls = app.split(/notify\(/).slice(1);
    const withUndo = calls.filter((c) => {
      const end = c.search(/\n {2,8}\);/);
      const body = end < 0 ? c : c.slice(0, end);
      return body.includes('label="되돌리기"');
    });
    expect(withUndo.length).toBeGreaterThanOrEqual(4);
    for (const c of withUndo) expect(c).toMatch(/'(record|question)-undo'/);
  });
});

import { describe, expect, it } from 'vitest';
import { EntryMemory, MAX_ENTRIES, ScrollPositions, openSections, openSectionsKey, scrollTargetFor } from '../scroll-memory';

describe('화면을 옮길 때 본문 자리(scrollTargetFor)', () => {
  it('앞으로 가는 이동(쌓기·바꿔 쓰기)은 맨 위', () => {
    expect(scrollTargetFor({ seq: 2, kind: 'push' }, 1, 640)).toBe(0);
    expect(scrollTargetFor({ seq: 2, kind: 'replace' }, 1, 640)).toBe(0);
  });

  it('뒤로 가기는 그 기록 칸에서 보던 자리, 적어 둔 게 없으면 맨 위', () => {
    expect(scrollTargetFor({ seq: 2, kind: 'pop' }, 1, 640)).toBe(640);
    expect(scrollTargetFor({ seq: 2, kind: 'pop' }, 1, undefined)).toBe(0);
  });

  it('이미 쓴 뒤로 가기 뒤에 앱 상태로 화면이 또 바뀌면 맨 위', () => {
    expect(scrollTargetFor({ seq: 2, kind: 'pop' }, 2, 640)).toBe(0);
  });
});

describe('기록 칸별 위치(ScrollPositions)', () => {
  it('칸마다 따로, 마지막 값', () => {
    const p = new ScrollPositions();
    p.set('a', 100);
    p.set('b', 300);
    p.set('a', 120);
    expect(p.get('a')).toBe(120);
    expect(p.get('b')).toBe(300);
    expect(p.get('c')).toBeUndefined();
  });

  it(`${MAX_ENTRIES}칸이 넘으면 가장 오래 안 쓴 칸부터 잊는다`, () => {
    const p = new ScrollPositions();
    for (let i = 0; i <= MAX_ENTRIES; i += 1) p.set(`k${i}`, i);
    expect(p.get('k0')).toBeUndefined();
    expect(p.get(`k${MAX_ENTRIES}`)).toBe(MAX_ENTRIES);
  });
});

describe('펼친 섹션(기술 찾아보기 2차 5, openSections)', () => {
  it('기록 칸 + 기술마다 따로 기억한다(바꿔 쓰기로 칸이 같아도 기술이 다르면 처음 모양)', () => {
    openSections.set(openSectionsKey('k1', 'seoi-nage'), ['entry', 'mistakes']);
    expect(openSections.get(openSectionsKey('k1', 'seoi-nage'))).toEqual(['entry', 'mistakes']);
    expect(openSections.get(openSectionsKey('k1', 'ippon-seoi-nage'))).toBeUndefined();
    expect(openSections.get(openSectionsKey('k2', 'seoi-nage'))).toBeUndefined();
  });

  it('스크롤 자리와 같이 오래된 칸부터 잊는다', () => {
    const memory = new EntryMemory<string[]>();
    for (let i = 0; i <= MAX_ENTRIES; i++) memory.set(`e${i}`, ['entry']);
    expect(memory.get('e0')).toBeUndefined();
    expect(memory.get(`e${MAX_ENTRIES}`)).toEqual(['entry']);
  });
});

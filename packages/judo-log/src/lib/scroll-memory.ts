/**
 * 화면을 옮길 때 본문 스크롤(오너 제보, Z씨 결정). 규칙은 여기 한 곳에서 정한다.
 *
 * - 앞으로 가는 이동(새 주소를 쌓거나 바꿔 쓰기, 흐름 안에서 다음 단계로)은 새 화면을 맨 위에서 연다.
 * - 뒤로 가기(앱의 뒤로 버튼과 브라우저·휴대폰 뒤로 가기, 둘 다 `popstate`)는 그 기록 칸에서 보던 자리로 돌아간다.
 * - 같은 화면 안의 탭 바꾸기·시트 열고 닫기는 화면 열쇠(`screenKey`)가 바뀌지 않아 움직이지 않는다.
 *   시트는 주소를 쌓지만 뒤에 깔린 화면이 그대로라 열쇠가 같다.
 * - 시트와 Dock은 건드리지 않고 본문만. 움직임 없이 바로.
 *
 * DOM을 만지는 쪽은 `components/ScrollMemory.ts`다. 여기는 순수 함수와 기록 칸별 위치 보관만.
 */

export type NavigationKind = 'push' | 'replace' | 'pop';

/** 마지막 주소 이동. `seq`는 이동마다 1씩 는다(한 이동을 한 번만 쓰려고) */
export interface Navigation {
  seq: number;
  kind: NavigationKind;
}

/**
 * 화면 열쇠가 바뀌었을 때 본문을 둘 자리. 아직 쓰지 않은 뒤로 가기 이동이면 그 기록 칸에서 보던 자리, 아니면 맨 위.
 * 뒤로 간 뒤 같은 이동 안에서 앱 상태로 화면이 또 바뀌면(이미 쓴 이동) 맨 위다.
 */
export function scrollTargetFor(nav: Navigation, handledSeq: number, saved: number | undefined): number {
  return nav.kind === 'pop' && nav.seq !== handledSeq ? (saved ?? 0) : 0;
}

/** 이만큼 넘게 쌓이면 오래된 기록 칸부터 잊는다 */
export const MAX_ENTRIES = 50;

/** 기록 칸(`history.state.key`)마다 기억하는 값. 오래된 칸부터 잊는다 */
export class EntryMemory<T> {
  private readonly map = new Map<string, T>();

  set(key: string, value: T): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > MAX_ENTRIES) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }

  get(key: string): T | undefined {
    return this.map.get(key);
  }
}

/** 기록 칸마다 본문 스크롤 위치 */
export class ScrollPositions extends EntryMemory<number> {}

/**
 * 기술 상세 자세히 탭에서 펼친 섹션(기술 찾아보기 2차 5). 스크롤 자리와 같은 방식: 뒤로 가면 그 칸에서 펼쳐 둔 대로,
 * 앞으로 가면(새 칸) 처음 모양(들어가는 법만). 바꿔 쓰기는 칸이 같아 기술 ID를 열쇠에 함께 넣는다.
 */
export const openSections = new EntryMemory<string[]>();
export const openSectionsKey = (entryKey: string, techniqueId: string) => `${entryKey}:${techniqueId}`;

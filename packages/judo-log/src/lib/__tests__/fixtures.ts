/**
 * 통합 전 judo-log가 `judo-log:state:v1`에 실제로 쓰던 모양의 데이터.
 * 기본 카드 일부, 사용자가 만든 카드(내 메모·순서), 세션, 메모, 연습 횟수, 복습 기록이 다 들어 있다.
 */
export function v1Fixture() {
  return {
    cards: [
      {
        id: 'seed-tech-osoto',
        type: '명칭',
        front: '바깥쪽에서 …?',
        back: '밭다리후리기',
        techniqueId: 'osoto',
        step: 2,
        dueDate: '2026-12-08',
        isSeed: true,
      },
      {
        id: 'seed-ukemi-mental-back',
        type: '심상',
        front: '눈 감고 후방낙법을 3회 해봐. 턱을 당기는 순간까지.',
        step: 1,
        dueDate: '2026-12-07',
        isSeed: true,
      },
      {
        id: 'card-a-1',
        techniqueId: 'kesa',
        type: '내 메모',
        front: '곁누르기 — 내가 적어둔 포인트는?',
        back: '다리 크게 벌려',
        memoDate: '2026-11-30',
        step: 1,
        dueDate: '2026-12-03',
      },
      {
        id: 'card-a-2',
        techniqueId: 'kesa',
        type: '순서',
        front: '곁누르기를 4단계로 떠올려봐',
        step: 1,
        dueDate: '2026-12-03',
      },
      {
        id: 'card-a-3',
        techniqueId: 'juji-gatame',
        type: '내 메모',
        front: '팔가로누워꺾기 — 내가 적어둔 포인트는?',
        back: '엉덩이를 붙여',
        step: 0,
        dueDate: '2026-12-05',
      },
      {
        id: 'card-x',
        techniqueId: 'not-a-technique',
        type: '내 메모',
        front: '?',
        back: '모르는 기술',
        step: 0,
        dueDate: '2026-12-05',
      },
    ],
    sessions: [
      {
        id: 's1',
        date: '2026-11-30',
        techniqueIds: ['kesa', 'juji-gatame'],
        unknownNotes: [],
        organizedAt: '2026-12-01',
      },
      { id: 's2', date: '2026-12-03', techniqueIds: ['osoto', 'kouchi', 'osoto'], unknownNotes: ['발로 걸었음'] },
    ],
    notes: {
      kesa: [{ memo: '다리 크게 벌려', date: '2026-11-30' }],
      'juji-gatame': [{ memo: '엉덩이를 붙여', date: '2026-11-30' }],
    },
    reps: { kesa: 1, 'juji-gatame': 1, osoto: 2, kouchi: 1 },
    reviewLog: [{ cardId: 'card-a-1', date: '2026-12-01', grade: 2 }],
    settings: { trainingWeekdays: [2, 4] },
    reviewProgress: { queue: ['card-a-1', 'card-a-2'], index: 1, date: '2026-12-05' },
  };
}

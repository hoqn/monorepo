/**
 * 화면 확인용 저장 상태(`judo-log:state:v2`). 기록·메모·질문이 조금씩 있는 사용자.
 * 카드는 비워 두면 앱이 기본 카드로 채운다(키 단위 복구).
 */
function iso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fixtureState({ autoplayVideo = true, questions = true, today = new Date() } = {}) {
  const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return iso(d);
  };
  return {
    schemaVersion: 2,
    sessions: [
      { id: 's1', date: daysAgo(8), techniqueIds: ['o-soto-gari', 'kesa-gatame'], unknownNotes: [], organizedAt: daysAgo(7) },
      { id: 's2', date: daysAgo(3), techniqueIds: ['seoi-nage', 'o-uchi-gari'], unknownNotes: ['발로 걸었음'] },
    ],
    notes: {
      'o-soto-gari': [{ memo: '오금으로 오금을. 끌어당기는 손 놓지 않기', date: daysAgo(7) }],
      'kesa-gatame': [{ memo: '머리 쪽으로 안 넘어가게 다리 넓게', date: daysAgo(7) }],
    },
    reps: { 'o-soto-gari': 2, 'kesa-gatame': 1, 'seoi-nage': 1, 'o-uchi-gari': 1 },
    reviewLog: [],
    settings: { trainingWeekdays: [2, 4], autoplayVideo },
    reviewProgress: null,
    checkins: [],
    questions: questions
      ? [
          {
            id: 'q-fixture-1',
            techniqueId: 'o-soto-gari',
            text: '제가 지금 밭다리후리기 받는 낙법 몇 단계까지 해도 돼요?',
            origin: 'guide',
            addedAt: daysAgo(2),
          },
          {
            id: 'q-fixture-2',
            techniqueId: 'seoi-nage',
            text: '업어치기가 막혔을 때 바로 이어 갈 기술은 뭐가 좋아요?',
            origin: 'guide',
            addedAt: daysAgo(1),
          },
        ]
      : [],
  };
}

/** 페이지에 상태를 넣고 다시 연다. */
export async function seed(page, base, state) {
  await page.goto(`${base}/#/`, 300);
  await page.eval(`localStorage.clear(); localStorage.setItem('judo-log:state:v2', ${JSON.stringify(JSON.stringify(state))}); true`);
}

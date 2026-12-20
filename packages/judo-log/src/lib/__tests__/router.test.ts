import { describe, expect, it } from 'vitest';
import { backTargetOf, parseHash, routeToPath, type Route } from '../router';
import { byId } from '../../data/techniques';

const isTechnique = (id: string) => byId(id) !== undefined;
const parse = (hash: string) => parseHash(hash, isTechnique);

describe('새 주소', () => {
  it.each<[string, Route]>([
    ['', { name: 'week' }],
    ['#/', { name: 'week' }],
    ['#/tech', { name: 'tech' }],
    ['#/tech/o-soto-gari', { name: 'tech-detail', id: 'o-soto-gari' }],
    ['#/tech/basics', { name: 'basics' }],
    ['#/tech/glossary', { name: 'glossary' }],
    ['#/tech/seoi-nage/vs', { name: 'tech-compare', id: 'seoi-nage' }],
    ['#/tech/o-uchi-gari/vs/o-soto-gari', { name: 'tech-compare', id: 'o-uchi-gari', with: 'o-soto-gari' }],
    ['#/tech/o-uchi-gari/pick', { name: 'tech-pick', id: 'o-uchi-gari' }],
    ['#/log', { name: 'log' }],
    ['#/log?date=2026-12-10', { name: 'log', date: '2026-12-10' }],
    ['#/checkin', { name: 'checkin' }],
    ['#/settings', { name: 'settings' }],
    ['#/rhythm', { name: 'rhythm' }],
    ['#/organize', { name: 'organize' }],
    ['#/log/session-1', { name: 'log-edit', id: 'session-1' }],
    ['#/organize/session-1', { name: 'organize', id: 'session-1' }],
    ['#/review', { name: 'review' }],
  ])('%s', (hash, route) => {
    expect(parse(hash)).toEqual({ route });
  });

  it('routeToPath와 parseHash가 왕복한다', () => {
    const routes: Route[] = [
      { name: 'week' },
      { name: 'tech' },
      { name: 'tech-detail', id: 'uchi-mata' },
      { name: 'tech-compare', id: 'o-uchi-gari' },
      { name: 'tech-compare', id: 'o-uchi-gari', with: 'o-soto-gari' },
      { name: 'tech-pick', id: 'o-uchi-gari' },
      { name: 'basics' },
      { name: 'glossary' },
      { name: 'log', date: '2026-12-01' },
      { name: 'settings' },
      { name: 'log-edit', id: 'session-ab12' },
      { name: 'organize', id: 'session-ab12' },
      { name: 'organize' },
    ];
    routes.forEach((r) => expect(parse(`#${routeToPath(r)}`).route).toEqual(r));
  });

  it('이상한 날짜는 무시한다', () => {
    expect(parse('#/log?date=yesterday')).toEqual({ route: { name: 'log' } });
  });
});

describe('옛 judo 사전 앱 주소는 리다이렉트', () => {
  it.each([
    ['#/techniques/seoi-nage', '/tech/seoi-nage'],
    ['#/techniques', '/tech'],
    ['#/glossary', '/tech/glossary'],
    ['#/basics', '/tech/basics'],
    ['#/quiz', '/tech'],
    ['#/techniques/nope', '/tech'],
  ])('%s → %s', (hash, redirect) => {
    expect(parse(hash).redirect).toBe(redirect);
  });

  it('judo의 46개 기술 ID가 전부 상세로 간다', () => {
    ['seoi-nage', 'de-ashi-harai', 'kuzure-kesa-gatame', 'ashi-garami', 'ude-hishigi-sankaku-gatame'].forEach((id) =>
      expect(parse(`#/techniques/${id}`).route).toEqual({ name: 'tech-detail', id }),
    );
  });
});

describe('없는 주소', () => {
  it('없는 기술은 기술 목록으로', () => {
    expect(parse('#/tech/nope')).toEqual({ route: { name: 'tech' }, redirect: '/tech' });
  });
  it('옛 judo-log 기술 ID는 새 ID로', () => {
    expect(parse('#/tech/nope/vs')).toEqual({ route: { name: 'tech' }, redirect: '/tech' });
    expect(parse('#/tech/osoto/vs')).toEqual({
      route: { name: 'tech-compare', id: 'o-soto-gari' },
      redirect: '/tech/o-soto-gari/vs',
    });
    expect(parse('#/tech/osoto')).toEqual({
      route: { name: 'tech-detail', id: 'o-soto-gari' },
      redirect: '/tech/o-soto-gari',
    });
  });
  it('모르는 주소는 이번 주로', () => {
    expect(parse('#/what')).toEqual({ route: { name: 'week' }, redirect: '/' });
    expect(parse('#/tech/a/b')).toEqual({ route: { name: 'week' }, redirect: '/' });
  });
});

describe('대련 계획 주소(6라운드)', () => {
  it('#/plan과 미리 채우기 매개변수, 바꾸기 시트', async () => {
    const { parseHash, routeToPath } = await import('../router');
    const yes = () => true;
    expect(parseHash('#/plan', yes).route).toEqual({ name: 'plan' });
    expect(parseHash('#/plan?moment=chain&from=next', yes).route).toEqual({ name: 'plan', moment: 'chain', from: 'next' });
    expect(parseHash('#/plan?moment=jump&from=x', yes).route).toEqual({ name: 'plan' });
    expect(parseHash('#/plan/change', yes).route).toEqual({ name: 'plan-change' });
    expect(routeToPath({ name: 'plan', moment: 'move', from: 'easier' })).toBe('/plan?moment=move&from=easier');
    expect(routeToPath({ name: 'plan' })).toBe('/plan');
  });
});

describe('기술 상세 뒤로 단추(기술 찾아보기 2차 5, backTargetOf)', () => {
  it('바로 앞 칸이 다른 기술 상세면 그 기술', () => {
    expect(backTargetOf('/tech/ippon-seoi-nage', 'seoi-nage', isTechnique)).toEqual({ kind: 'technique', id: 'ippon-seoi-nage' });
  });
  it('다른 기술의 비교 시트에서 「상세로 가기」로 왔어도(바꿔 쓰기라 앞 칸은 그 기술 상세) 그 기술', () => {
    expect(backTargetOf('/tech/seoi-nage/vs', 'ippon-seoi-nage', isTechnique)).toEqual({ kind: 'technique', id: 'seoi-nage' });
  });
  it('같은 기술(자기 비교 시트), 기술 목록, 이번 주, 처음 연 주소면 「기술」', () => {
    expect(backTargetOf('/tech/seoi-nage', 'seoi-nage', isTechnique)).toEqual({ kind: 'tech' });
    expect(backTargetOf('/tech', 'seoi-nage', isTechnique)).toEqual({ kind: 'tech' });
    expect(backTargetOf('/', 'seoi-nage', isTechnique)).toEqual({ kind: 'tech' });
    expect(backTargetOf('', 'seoi-nage', isTechnique)).toEqual({ kind: 'tech' });
    expect(backTargetOf(null, 'seoi-nage', isTechnique)).toEqual({ kind: 'tech' });
  });
  it('없는 기술 주소면 「기술」', () => {
    expect(backTargetOf('/tech/no-such-technique', 'seoi-nage', isTechnique)).toEqual({ kind: 'tech' });
  });
});

describe('고른 짝 주소(10차 써 보기 1)', () => {
  it('없는 기술·자기 자신과의 짝은 상세로', () => {
    expect(parse('#/tech/o-uchi-gari/vs/nope').redirect).toBe('/tech/o-uchi-gari');
    expect(parse('#/tech/o-uchi-gari/vs/o-uchi-gari').redirect).toBe('/tech/o-uchi-gari');
    expect(parse('#/tech/nope/pick').redirect).toBe('/tech');
  });
});

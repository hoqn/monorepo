/** 웹 연결 세트 공유 링크: 앱(judoapp://import-set)과 같은 규칙인지 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '@/data/techniques';
import {
  DEFAULT_SET_NAME,
  MAX_SET_ITEMS,
  MAX_SET_NAME_LENGTH,
  buildAppDeepLink,
  buildWebSetUrl,
  parseSetShareParams,
} from '../src/lib/set-share';

const parse = (search: string) => parseSetShareParams(new URLSearchParams(search));
const appFile = (rel: string) => readFileSync(fileURLToPath(new URL(`../../judo-app/src/${rel}`, import.meta.url)), 'utf8');

describe('앱과 같은 값', () => {
  it('개수·이름 길이·기본 이름·스킴이 앱 원본과 같다', () => {
    const storage = appFile('lib/storage.ts');
    const share = appFile('lib/playlist-share.ts');
    expect(storage).toContain(`export const MAX_PLAYLIST_ITEMS = ${MAX_SET_ITEMS};`);
    expect(storage).toContain(`export const MAX_PLAYLIST_NAME_LENGTH = ${MAX_SET_NAME_LENGTH};`);
    expect(share).toContain(`SHARED_SET_FALLBACK_NAME = '${DEFAULT_SET_NAME}'`);
    expect(share).toContain(`COMBO_SHARE_SCHEME = 'judoapp'`);
  });
});

describe('parseSetShareParams', () => {
  it('이름과 순서를 그대로 읽는다', () => {
    expect(parse('name=입문+연결&ids=o-uchi-gari,o-soto-gari,kesa-gatame')).toEqual({
      name: '입문 연결',
      techniqueIds: ['o-uchi-gari', 'o-soto-gari', 'kesa-gatame'],
    });
  });

  it('없는 기술과 중복은 버리고 순서는 지킨다', () => {
    expect(parse('ids=seoi-nage,nope,seoi-nage,,%20o-goshi%20')?.techniqueIds).toEqual(['seoi-nage', 'o-goshi']);
  });

  it('남는 기술이 없거나 ids가 없으면 null', () => {
    expect(parse('')).toBeNull();
    expect(parse('name=세트')).toBeNull();
    expect(parse('ids=nope,also-nope')).toBeNull();
    expect(parse('ids=%E0%A4%A')).toBeNull();
  });

  it('최대 12개', () => {
    const ids = TECHNIQUES.slice(0, 20).map((t) => t.id);
    const r = parse(`ids=${ids.join(',')}`);
    expect(r?.techniqueIds).toEqual(ids.slice(0, MAX_SET_ITEMS));
  });

  it('이름: 비면 기본 이름, 공백은 한 칸, 30자까지', () => {
    expect(parse('ids=seoi-nage')?.name).toBe(DEFAULT_SET_NAME);
    expect(parse('name=%20%20&ids=seoi-nage')?.name).toBe(DEFAULT_SET_NAME);
    expect(parse('name=a%20%20%20b&ids=seoi-nage')?.name).toBe('a b');
    expect(parse(`name=${'가'.repeat(40)}&ids=seoi-nage`)?.name).toBe('가'.repeat(MAX_SET_NAME_LENGTH));
  });

  it('두 번 인코딩된 이름은 한 번 더 풀고, 잘못된 %는 그대로 둔다', () => {
    const twice = encodeURIComponent(encodeURIComponent('업어치기 세트'));
    expect(parse(`name=${twice}&ids=seoi-nage`)?.name).toBe('업어치기 세트');
    expect(parse('name=100%25&ids=seoi-nage')?.name).toBe('100%');
    expect(parse('name=%25E0%25A4%25A&ids=seoi-nage')?.name).toBe('%E0%A4%A');
  });

  it('ids가 통째로 한 번 더 인코딩돼 와도 읽는다', () => {
    expect(parse(`ids=${encodeURIComponent('seoi-nage,o-goshi')}`)?.techniqueIds).toEqual(['seoi-nage', 'o-goshi']);
    expect(parse(`ids=${encodeURIComponent(encodeURIComponent('seoi-nage,o-goshi'))}`)?.techniqueIds).toEqual(['seoi-nage', 'o-goshi']);
  });
});

describe('링크 만들기', () => {
  it('앱 링크는 judoapp://import-set, 이름은 인코딩, ids는 걸러서', () => {
    expect(buildAppDeepLink('입문 연결', ['o-uchi-gari', 'nope', 'o-uchi-gari', 'kesa-gatame'])).toBe(
      `judoapp://import-set?name=${encodeURIComponent('입문 연결')}&ids=o-uchi-gari,kesa-gatame`,
    );
    expect(buildAppDeepLink('  ', ['seoi-nage'])).toBe(
      `judoapp://import-set?name=${encodeURIComponent(DEFAULT_SET_NAME)}&ids=seoi-nage`,
    );
  });

  it('특수 글자 이름도 그대로 돌아온다', () => {
    const name = '연결 & 세트 #1 ?=+%';
    const url = buildWebSetUrl(name, ['seoi-nage', 'tai-otoshi']);
    expect(url.startsWith('/set/?name=')).toBe(true);
    const back = parse(url.slice('/set/?'.length));
    expect(back).toEqual({ name, techniqueIds: ['seoi-nage', 'tai-otoshi'] });
  });

  it('앱 링크와 웹 링크는 같은 쿼리를 쓴다', () => {
    const ids = ['seoi-nage', 'o-uchi-gari'];
    expect(buildAppDeepLink('세트', ids).split('?')[1]).toBe(buildWebSetUrl('세트', ids).split('?')[1]);
  });
});

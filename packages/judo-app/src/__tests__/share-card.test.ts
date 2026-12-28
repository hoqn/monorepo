import { describe, expect, it } from 'vitest';
import appJson from '../../app.json';
import { TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { SHARED_SET_FALLBACK_NAME } from '@/lib/playlist-share';
import { MAX_PLAYLIST_ITEMS, MAX_PLAYLIST_NAME_LENGTH } from '@/lib/storage';
import { SHARE_CARD_MAX_ROWS, buildShareCardModel, shareCardDensity } from '@/lib/share-card';

const THROW = TECHNIQUES.filter((t) => groupOf(t.category) === '메치기');
const GRAPPLE = TECHNIQUES.filter((t) => groupOf(t.category) === '굳히기');
const ids = (n: number) => TECHNIQUES.slice(0, n).map((t) => t.id);

describe('buildShareCardModel', () => {
  it('1 item: hero density, numbered from 1, group tint label', () => {
    const t = THROW[0];
    const m = buildShareCardModel('내 주특기', [t.id]);
    expect(m.name).toBe('내 주특기');
    expect(m.items).toEqual([{ index: 1, ko: t.ko, group: '메치기' }]);
    expect(m.density).toBe('hero');
    expect(m.overflow).toBe(0);
    expect(m.total).toBe(1);
  });

  it('3 items: keeps order and mixes 메치기 / 굳히기', () => {
    const picked = [THROW[1].id, THROW[2].id, GRAPPLE[0].id];
    const m = buildShareCardModel('시합 루틴', picked);
    expect(m.items.map((x) => x.index)).toEqual([1, 2, 3]);
    expect(m.items.map((x) => x.ko)).toEqual(picked.map((id) => byId(id)!.ko));
    expect(m.items.map((x) => x.group)).toEqual(['메치기', '메치기', '굳히기']);
    expect(m.density).toBe('hero');
  });

  it('6 items: regular density', () => {
    const m = buildShareCardModel('오늘 도장 복습', ids(6));
    expect(m.items).toHaveLength(6);
    expect(m.density).toBe('regular');
    expect(m.overflow).toBe(0);
  });

  it('maximum items all fit on one card (compact, no overflow)', () => {
    expect(SHARE_CARD_MAX_ROWS).toBe(MAX_PLAYLIST_ITEMS);
    const m = buildShareCardModel('최대 세트', ids(MAX_PLAYLIST_ITEMS));
    expect(m.items).toHaveLength(MAX_PLAYLIST_ITEMS);
    expect(m.items[MAX_PLAYLIST_ITEMS - 1].index).toBe(MAX_PLAYLIST_ITEMS);
    expect(m.density).toBe('compact');
    expect(m.overflow).toBe(0);
  });

  it('more ids than the maximum are cut like the share link', () => {
    const m = buildShareCardModel('넘침', ids(MAX_PLAYLIST_ITEMS + 5));
    expect(m.total).toBe(MAX_PLAYLIST_ITEMS);
    expect(m.overflow).toBe(0);
  });

  it('a smaller row limit shows the first rows plus an overflow count', () => {
    const m = buildShareCardModel('줄 제한', ids(8), 5);
    expect(m.items.map((x) => x.index)).toEqual([1, 2, 3, 4]);
    expect(m.overflow).toBe(4);
    expect(m.total).toBe(8);
    expect(m.items.length + m.overflow).toBe(m.total);
  });

  it('drops unknown and duplicate ids', () => {
    const a = THROW[0].id;
    const b = GRAPPLE[0].id;
    const m = buildShareCardModel('정리', ['없는-기술', a, ` ${a} `, '', b, a, 'nope']);
    expect(m.items.map((x) => x.ko)).toEqual([byId(a)!.ko, byId(b)!.ko]);
    expect(m.items.map((x) => x.index)).toEqual([1, 2]);
    expect(m.total).toBe(2);
  });

  it('empty or blank name falls back to the shared-link name', () => {
    expect(buildShareCardModel('', ids(2)).name).toBe(SHARED_SET_FALLBACK_NAME);
    expect(buildShareCardModel('   \n  ', ids(2)).name).toBe(SHARED_SET_FALLBACK_NAME);
  });

  it('longest allowed name is kept whole, collapsed whitespace, and longer names are cut', () => {
    const longest = '가'.repeat(MAX_PLAYLIST_NAME_LENGTH);
    expect(buildShareCardModel(longest, ids(3)).name).toBe(longest);
    expect(buildShareCardModel(`${longest}나다`, ids(3)).name).toBe(longest);
    expect(buildShareCardModel('  업어치기   연결  ', ids(1)).name).toBe('업어치기 연결');
  });

  it('no valid ids gives an empty card model', () => {
    const m = buildShareCardModel('빈 세트', ['nope']);
    expect(m.items).toEqual([]);
    expect(m.total).toBe(0);
    expect(m.overflow).toBe(0);
  });
});

describe('shareCardDensity', () => {
  it('steps hero, regular, compact by count', () => {
    expect([1, 3, 4, 6, 7, MAX_PLAYLIST_ITEMS].map(shareCardDensity)).toEqual([
      'hero',
      'hero',
      'regular',
      'regular',
      'compact',
      'compact',
    ]);
  });
});

describe('saving the card from the share sheet', () => {
  it('declares why the app adds to Photos (iOS blocks saving without it)', () => {
    expect(appJson.expo.ios.infoPlist.NSPhotoLibraryAddUsageDescription).toBeTruthy();
  });
});

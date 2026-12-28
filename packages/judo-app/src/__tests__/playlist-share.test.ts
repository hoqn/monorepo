import { describe, expect, it } from 'vitest';
import appJson from '../../app.json';
import { TECHNIQUES, byId } from '@/data/techniques';
import { APP_NAME } from '@/lib/app-name';
import { MAX_PLAYLIST_ITEMS, MAX_PLAYLIST_NAME_LENGTH } from '@/lib/storage';
import {
  SHARED_SET_FALLBACK_NAME,
  buildComboShareMessage,
  buildComboShareUrl,
  parseComboImportParams,
} from '@/lib/playlist-share';

/** URL 쿼리를 라우터처럼 한 번 풀어 준다 */
function paramsOf(url: string): { name?: string; ids?: string } {
  const query = url.split('?')[1] ?? '';
  const out: Record<string, string> = {};
  for (const pair of query.split('&')) {
    const [k, v = ''] = pair.split('=');
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

describe('buildComboShareUrl', () => {
  it('builds a judoapp://import-set deep link with encoded Korean name', () => {
    const url = buildComboShareUrl('  내 주특기 연결 ', ['seoi-nage', 'tai-otoshi']);
    expect(url).toBe(
      `judoapp://import-set?name=${encodeURIComponent('내 주특기 연결')}&ids=seoi-nage,tai-otoshi`,
    );
  });

  it('drops unknown and duplicate ids', () => {
    const url = buildComboShareUrl('세트', ['seoi-nage', 'nope', 'seoi-nage', 'o-goshi']);
    expect(url.endsWith('&ids=seoi-nage,o-goshi')).toBe(true);
  });
});

describe('buildComboShareMessage', () => {
  it('contains name, arrow flow and url without em-dashes', () => {
    const ids = ['seoi-nage', 'tai-otoshi'];
    const msg = buildComboShareMessage('시합 루틴', ids);
    expect(msg).toContain('시합 루틴');
    expect(msg).toContain(`${byId('seoi-nage')!.ko} → ${byId('tai-otoshi')!.ko}`);
    expect(msg).toContain(buildComboShareUrl('시합 루틴', ids));
    expect(msg).not.toMatch(/[—–]/);
  });
});

describe('parseComboImportParams', () => {
  it('round-trips a shared url', () => {
    const ids = ['seoi-nage', 'tai-otoshi', 'o-goshi'];
    const p = paramsOf(buildComboShareUrl('오늘 도장 복습', ids));
    expect(parseComboImportParams(p.name, p.ids)).toEqual({
      name: '오늘 도장 복습',
      techniqueIds: ids,
    });
  });

  it('decodes a still-encoded Korean name and accepts array params', () => {
    const parsed = parseComboImportParams([encodeURIComponent('업어치기 연결')], ['seoi-nage']);
    expect(parsed).toEqual({ name: '업어치기 연결', techniqueIds: ['seoi-nage'] });
  });

  it('filters invalid and duplicate ids', () => {
    const parsed = parseComboImportParams('세트', 'seoi-nage,,bogus,seoi-nage, o-goshi');
    expect(parsed?.techniqueIds).toEqual(['seoi-nage', 'o-goshi']);
  });

  it('returns null for empty or garbage params', () => {
    expect(parseComboImportParams(undefined, undefined)).toBeNull();
    expect(parseComboImportParams('세트', '')).toBeNull();
    expect(parseComboImportParams('세트', 'x,y,%E0%A4%A')).toBeNull();
    expect(parseComboImportParams([], [])).toBeNull();
  });

  it('falls back to a default name and caps name length', () => {
    expect(parseComboImportParams('   ', 'seoi-nage')?.name).toBe(SHARED_SET_FALLBACK_NAME);
    expect(parseComboImportParams('%E0%A4%A', 'seoi-nage')?.name).toBe('%E0%A4%A');
    const long = '가'.repeat(MAX_PLAYLIST_NAME_LENGTH + 10);
    expect(parseComboImportParams(long, 'seoi-nage')?.name).toHaveLength(MAX_PLAYLIST_NAME_LENGTH);
  });

  it(`caps at ${MAX_PLAYLIST_ITEMS} techniques`, () => {
    const ids = TECHNIQUES.slice(0, MAX_PLAYLIST_ITEMS + 5).map((t) => t.id);
    expect(ids.length).toBeGreaterThan(MAX_PLAYLIST_ITEMS);
    const parsed = parseComboImportParams('많은 세트', ids.join(','));
    expect(parsed?.techniqueIds).toEqual(ids.slice(0, MAX_PLAYLIST_ITEMS));
  });
});

describe('app name', () => {
  it('matches app.json and appears in the share message', () => {
    expect(appJson.expo.name).toBe(APP_NAME);
    expect(buildComboShareMessage('세트', ['seoi-nage'])).toContain(`${APP_NAME} 앱에서 받기: `);
  });
});

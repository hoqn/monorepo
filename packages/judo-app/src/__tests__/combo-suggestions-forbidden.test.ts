import { describe, expect, it, vi } from 'vitest';
import { byId } from '../data/techniques';

// 실제 데이터에는 금지 기술로 가는 연결이 없다(data-integrity). 그래도 연결이 생겨도 권하지 않는지 본다.
vi.mock('../data/technique-guides', () => {
  const edge = (to: string) => ({ toTechniqueId: to, direction: 'to', name: '', how: '연결', sourceIds: [] });
  return {
    GUIDE_FILE: {
      guides: [
        { techniqueId: 'ude-hishigi-juji-gatame', combinations: [edge('ashi-garami'), edge('ude-garami')] },
        { techniqueId: 'ashi-garami', combinations: [edge('ude-hishigi-ude-gatame')] },
      ],
    },
  };
});

const { suggestNextForPlaylist } = await import('../lib/combo-suggestions');

describe('suggestNextForPlaylist with a forbidden technique', () => {
  it('never offers a forbidden technique as 이어서 걸기 좋은 기술', () => {
    expect(byId('ashi-garami')?.isForbidden).toBe(true);
    const out = suggestNextForPlaylist(['ude-hishigi-juji-gatame']);
    expect(out.map((s) => s.techniqueId)).toEqual(['ude-garami']);
  });

  it('still suggests from a set that already holds the forbidden technique', () => {
    const ids = suggestNextForPlaylist(['ashi-garami']).map((s) => s.techniqueId);
    expect(ids).toContain('ude-hishigi-ude-gatame');
    expect(ids).not.toContain('ashi-garami');
  });
});

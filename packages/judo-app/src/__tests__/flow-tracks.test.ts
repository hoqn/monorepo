import { describe, expect, it } from 'vitest';
import { TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { CONFUSABLES } from '@/data/confusables';
import {
  CURATED_TRACKS,
  GOKYO_GROUPS,
  gokyoGroupFor,
  gokyoLabelFor,
  trackBySlug,
} from '@/data/tracks';
import { featuredChains, flowFor, flowHubs } from '@/lib/flow-graph';

describe('Gokyo-no-Waza & curated learning tracks integrity', () => {
  it('maps all 29 throws across GOKYO_GROUPS with 0 missing, 0 duplicates, and 0 non-throws', () => {
    const allThrows = TECHNIQUES.filter((t) => groupOf(t.category) === '메치기');
    expect(allThrows.length).toBe(29);

    const seen = new Set<string>();
    for (const group of GOKYO_GROUPS) {
      for (const id of group.techniqueIds) {
        const tech = byId(id);
        expect(tech, `Gokyo id ${id} should exist in TECHNIQUES`).toBeDefined();
        expect(
          groupOf(tech!.category),
          `Gokyo id ${id} should be a throw (메치기)`,
        ).toBe('메치기');
        expect(seen.has(id), `duplicate Gokyo throw id: ${id}`).toBe(false);
        seen.add(id);
      }
    }

    expect(seen.size).toBe(allThrows.length);
    for (const t of allThrows) {
      expect(seen.has(t.id), `throw ${t.id} missing from GOKYO_GROUPS`).toBe(true);
    }

    // Exact canonical coverage counts verified against Kodokan 1920 Gokyo-no-Waza
    expect(GOKYO_GROUPS.map((g) => [g.id, g.techniqueIds.length, g.canonicalTotal])).toEqual([
      ['dai-ikkyo', 8, 8],
      ['dai-nikyo', 8, 8],
      ['dai-sankyo', 5, 8],
      ['dai-yonkyo', 3, 8],
      ['dai-gokyo', 1, 8],
      ['gokyo-extra', 4, null],
    ]);

    expect(gokyoLabelFor('seoi-nage')).toBe('제1교');
    expect(gokyoLabelFor('uchi-mata')).toBe('제2교');
    expect(gokyoLabelFor('tomoe-nage')).toBe('제3교');
    expect(gokyoLabelFor('uki-otoshi')).toBe('제4교');
    expect(gokyoLabelFor('ura-nage')).toBe('제5교');
    expect(gokyoLabelFor('ippon-seoi-nage')).toBe('고쿄 외 메치기');
    expect(gokyoGroupFor('kesa-gatame')).toBeUndefined();
  });

  it('validates all CURATED_TRACKS sections against TECHNIQUES, FUNDAMENTALS, and CONFUSABLES', () => {
    const fundamentalIds = new Set(FUNDAMENTALS.map((f) => f.id));

    expect(CURATED_TRACKS.map((t) => t.slug)).toEqual([
      'gokyo',
      'beginner-path',
      'grappling-escapes',
      'combos-focus',
    ]);

    for (const track of CURATED_TRACKS) {
      expect(trackBySlug(track.slug)).toBe(track);
      expect(track.sections.length).toBeGreaterThan(0);

      for (const section of track.sections) {
        for (const fid of section.fundamentalIds ?? []) {
          expect(fundamentalIds.has(fid), `${track.slug}/${section.id} invalid fundamental ${fid}`).toBe(
            true,
          );
        }
        for (const tid of section.techniqueIds ?? []) {
          expect(byId(tid), `${track.slug}/${section.id} invalid technique ${tid}`).toBeDefined();
        }
        for (const idx of section.confusableIndices ?? []) {
          expect(
            CONFUSABLES[idx],
            `${track.slug}/${section.id} invalid confusable index ${idx}`,
          ).toBeDefined();
        }
      }
    }

    expect(trackBySlug('unknown-track')).toBeUndefined();

    // All 6 osaekomi pins in grappling-escapes must have escape videos
    const grappling = trackBySlug('grappling-escapes')!;
    const pins = grappling.sections.find((s) => s.id === 'osaekomi-pins')!;
    expect(pins.techniqueIds?.length).toBe(6);
    for (const id of pins.techniqueIds ?? []) {
      expect(byId(id)?.escapeVideoId, `${id} should have escapeVideoId`).toBeTruthy();
    }
  });
});

describe('flow-graph deduplication, hubs, and verified multi-hop chains', () => {
  it('deduplicates symmetric combinations into 9 unique directed edges', () => {
    const totalOutgoing = TECHNIQUES.reduce(
      (sum, t) => sum + flowFor(t.id).outgoingCombinations.length,
      0,
    );
    const totalIncoming = TECHNIQUES.reduce(
      (sum, t) => sum + flowFor(t.id).incomingCombinations.length,
      0,
    );

    expect(totalOutgoing).toBe(9);
    expect(totalIncoming).toBe(9);

    // Every outgoing edge (a -> b) appears once as an incoming edge on b
    for (const t of TECHNIQUES) {
      const flow = flowFor(t.id);
      for (const outEdge of flow.outgoingCombinations) {
        const targetIncoming = flowFor(outEdge.techniqueId).incomingCombinations;
        expect(
          targetIncoming.filter((e) => e.techniqueId === t.id).length,
          `${t.id} -> ${outEdge.techniqueId} symmetry`,
        ).toBe(1);
      }
    }
  });

  it('merges and deduplicates overlapping guide.counters and defense.counters accurately', () => {
    // o-uchi-gari: 4 out, 1 in, 3 counteredBy (안다리되치기 deduped + ude-hishigi-juji-gatame + uki-otoshi), 0 rev, hasDefenseGuide
    const ouchi = flowFor('o-uchi-gari');
    expect(ouchi.outgoingCombinations.length).toBe(4);
    expect(ouchi.incomingCombinations.length).toBe(1);
    expect(ouchi.counteredBy.length).toBe(3);
    expect(ouchi.countersOthers.length).toBe(0);
    expect(ouchi.hasDefenseGuide).toBe(true);
    expect(ouchi.totalEdges).toBe(8);

    // o-soto-gari: 1 out, 1 in, 3 counteredBy (밭다리되치기 & 떠메치기 deduped + uki-otoshi)
    const osoto = flowFor('o-soto-gari');
    expect(osoto.outgoingCombinations.length).toBe(1);
    expect(osoto.incomingCombinations.length).toBe(1);
    expect(osoto.counteredBy.length).toBe(3);
    expect(osoto.hasDefenseGuide).toBe(true);
    expect(osoto.totalEdges).toBe(5);

    // ko-uchi-gari: 1 out, 0 in, 4 counteredBy (안뒤축되치기 deduped + hiza-guruma + de-ashi-harai + uki-otoshi)
    const kouchi = flowFor('ko-uchi-gari');
    expect(kouchi.outgoingCombinations.length).toBe(1);
    expect(kouchi.incomingCombinations.length).toBe(0);
    expect(kouchi.counteredBy.length).toBe(4);
    expect(kouchi.hasDefenseGuide).toBe(true);
    expect(kouchi.totalEdges).toBe(5);

    // uki-otoshi: 3 reverse counter edges (o-soto-gari, o-uchi-gari, ko-uchi-gari)
    const ukiOtoshi = flowFor('uki-otoshi');
    expect(ukiOtoshi.countersOthers.map((r) => r.againstTechniqueId).sort()).toEqual([
      'ko-uchi-gari',
      'o-soto-gari',
      'o-uchi-gari',
    ]);
    expect(ukiOtoshi.totalEdges).toBe(3);

    // Unknown ID returns clean empty flow
    expect(flowFor('non-existent').totalEdges).toBe(0);
  });

  it('ranks o-uchi-gari as top hub and lists all 17 participating techniques deterministically', () => {
    const hubs = flowHubs();
    expect(hubs.length).toBe(17);
    expect(hubs[0]?.techniqueId).toBe('o-uchi-gari');
    expect(hubs[0]?.totalEdges).toBe(8);

    for (let i = 1; i < hubs.length; i += 1) {
      expect(hubs[i - 1]!.totalEdges).toBeGreaterThanOrEqual(hubs[i]!.totalEdges);
    }
  });

  it('verifies every adjacent pair in featuredChains() is a real outgoing combination edge', () => {
    const chains = featuredChains();
    expect(chains.length).toBeGreaterThanOrEqual(3);

    const standingToPin = chains.find((c) => c.id === 'standing-to-pin');
    expect(standingToPin?.techniqueIds).toEqual([
      'tsurikomi-goshi',
      'o-uchi-gari',
      'o-soto-gari',
      'kesa-gatame',
      'yoko-shiho-gatame',
      'kami-shiho-gatame',
    ]);

    for (const chain of chains) {
      expect(chain.techniqueIds.length).toBeGreaterThanOrEqual(3);
      for (let i = 0; i < chain.techniqueIds.length - 1; i += 1) {
        const fromId = chain.techniqueIds[i]!;
        const toId = chain.techniqueIds[i + 1]!;
        const outgoingIds = flowFor(fromId).outgoingCombinations.map((e) => e.techniqueId);
        expect(
          outgoingIds,
          `chain ${chain.id}: missing verified edge ${fromId} -> ${toId}`,
        ).toContain(toId);
      }
    }
  });
});

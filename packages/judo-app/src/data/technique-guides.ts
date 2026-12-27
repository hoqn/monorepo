import raw from './technique-guides.json';
import { shortNameOfSourceId } from './source-names';
import type { GuideFile, GuideSource, TechniqueGuide } from './guide-types';

export const GUIDE_FILE = raw as GuideFile;

const BY_ID = new Map<string, TechniqueGuide>(GUIDE_FILE.guides.map((g) => [g.techniqueId, g]));
const SOURCE_BY_ID = new Map<string, GuideSource>(GUIDE_FILE.sources.map((s) => [s.id, s]));

export function guideFor(techniqueId: string): TechniqueGuide | undefined {
  return BY_ID.get(techniqueId);
}

export function sourceById(id: string): GuideSource | undefined {
  return SOURCE_BY_ID.get(id);
}

export function collectSources(ids: string[]): GuideSource[] {
  const list = [...new Set(ids)].map(sourceById).filter((s): s is GuideSource => s !== undefined);
  return [...list.filter((s) => s.kind === 'instructor'), ...list.filter((s) => s.kind !== 'instructor')];
}

export function sourceShortName(source: GuideSource): string {
  if (source.kind === 'instructor') return source.instructor;
  return shortNameOfSourceId(source.id) ?? source.publisher;
}

const STAGE = /^(\d+)단계:\s*/;

export function splitUkeStages(forUke: string[]): { stages: string[]; notes: string[] } {
  return {
    stages: forUke.filter((s) => STAGE.test(s)).map((s) => s.replace(STAGE, '')),
    notes: forUke.filter((s) => !STAGE.test(s)),
  };
}

export function guideSourceIds(guide: TechniqueGuide): string[] {
  return [
    ...guide.safety.sourceIds,
    ...guide.entry.sourceIds,
    ...(guide.cue?.sourceIds ?? []),
    ...guide.triggers.flatMap((x) => x.sourceIds),
    ...guide.situations.flatMap((x) => x.sourceIds),
    ...guide.combinations.flatMap((x) => x.sourceIds),
    ...guide.counters.flatMap((x) => x.sourceIds),
    ...guide.mistakes.flatMap((x) => x.sourceIds),
    ...guide.soloDrills.flatMap((x) => x.sourceIds),
  ];
}

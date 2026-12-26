import raw from './defense-guides.json';
import type { DefenseFile, DefenseGuide } from './defense-types';
import type { GuideSource } from './guide-types';
import { sourceById } from './technique-guides';

export const DEFENSE_FILE = raw as unknown as DefenseFile;

const BY_ID = new Map<string, DefenseGuide>(DEFENSE_FILE.guides.map((g) => [g.techniqueId, g]));
const OWN_SOURCES = new Map<string, GuideSource>(DEFENSE_FILE.sources.map((s) => [s.id, s]));

export function defenseFor(techniqueId: string | undefined): DefenseGuide | undefined {
  return techniqueId === undefined ? undefined : BY_ID.get(techniqueId);
}

export function defenseSources(ids: string[]): GuideSource[] {
  return [...new Set(ids)].flatMap((id) => {
    const source = OWN_SOURCES.get(id) ?? sourceById(id);
    return source === undefined ? [] : [source];
  });
}

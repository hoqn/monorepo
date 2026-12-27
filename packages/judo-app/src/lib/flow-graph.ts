import { byId, TECHNIQUES } from '@/data/techniques';
import { GUIDE_FILE } from '@/data/technique-guides';
import { DEFENSE_FILE, defenseFor } from '@/data/defense-guides';

export interface FlowEdge {
  techniqueId: string;
  note: string;
  direction: 'out' | 'in';
}

export interface CounterEdge {
  byTechniqueId: string | null;
  name: string;
  howToAvoid: string | null;
  /** 방어 가이드에 기록된 되치기 실행 설명(피하는 법과 구분해 보관한다) */
  counterHow?: string | null;
  source: 'guide' | 'defense';
}

export interface ReverseCounterEdge {
  againstTechniqueId: string;
  howToAvoid: string | null;
  counterHow?: string | null;
}

export interface TechniqueFlow {
  techniqueId: string;
  incomingCombinations: FlowEdge[];
  outgoingCombinations: FlowEdge[];
  counteredBy: CounterEdge[];
  countersOthers: ReverseCounterEdge[];
  hasDefenseGuide: boolean;
  totalEdges: number;
}

export interface FlowHub {
  techniqueId: string;
  outgoingCount: number;
  incomingCount: number;
  counterCount: number;
  totalEdges: number;
}

export interface FlowChain {
  id: string;
  title: string;
  subtitle: string;
  techniqueIds: string[];
}

interface DirectedCombo {
  fromId: string;
  toId: string;
  outNote: string;
  inNote: string;
}

function normalizeCounterName(name: string): string {
  return name
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/[\s·・\-]/g, '')
    .toLowerCase();
}

function buildGraphIndex(): {
  flows: Map<string, TechniqueFlow>;
  directedPairs: Set<string>;
} {
  // 1. 대칭 combinations(`direction: 'to'` / `'from'`)를 (fromId -> toId) 단방향 간선으로 중복 제거
  const comboMap = new Map<string, DirectedCombo>();

  for (const guide of GUIDE_FILE.guides) {
    for (const combo of guide.combinations) {
      const fromId = combo.direction === 'to' ? guide.techniqueId : combo.toTechniqueId;
      const toId = combo.direction === 'to' ? combo.toTechniqueId : guide.techniqueId;
      if (!byId(fromId) || !byId(toId) || fromId === toId) continue;

      const key = `${fromId}->${toId}`;
      const existing = comboMap.get(key);
      const how = combo.how.trim();
      if (!existing) {
        comboMap.set(key, {
          fromId,
          toId,
          outNote: how,
          inNote: how,
        });
      } else if (combo.direction === 'to') {
        existing.outNote = how;
      } else {
        existing.inNote = how;
      }
    }
  }

  const outgoingByTech = new Map<string, FlowEdge[]>();
  const incomingByTech = new Map<string, FlowEdge[]>();
  const directedPairs = new Set<string>();

  for (const [key, edge] of comboMap.entries()) {
    directedPairs.add(key);
    const outList = outgoingByTech.get(edge.fromId) ?? [];
    outList.push({ techniqueId: edge.toId, note: edge.outNote, direction: 'out' });
    outgoingByTech.set(edge.fromId, outList);

    const inList = incomingByTech.get(edge.toId) ?? [];
    inList.push({ techniqueId: edge.fromId, note: edge.inNote, direction: 'in' });
    incomingByTech.set(edge.toId, inList);
  }

  // 2. guide.counters + defense.counters 병합 및 중복 제거
  const counteredByTech = new Map<string, CounterEdge[]>();
  const reverseCountersByTech = new Map<string, ReverseCounterEdge[]>();

  const targetIds = new Set<string>([
    ...GUIDE_FILE.guides.map((g) => g.techniqueId),
    ...DEFENSE_FILE.guides.map((g) => g.techniqueId),
  ]);

  for (const techId of targetIds) {
    const guide = GUIDE_FILE.guides.find((g) => g.techniqueId === techId);
    const defense = defenseFor(techId);
    const merged = new Map<string, CounterEdge>();

    if (guide) {
      for (const c of guide.counters) {
        const key =
          c.byTechniqueId !== null
            ? `id:${c.byTechniqueId}`
            : `name:${normalizeCounterName(c.name)}`;
        const avoid = c.howToAvoid.trim() || null;
        const existing = merged.get(key);
        if (!existing || (existing.howToAvoid === null && avoid !== null)) {
          merged.set(key, {
            byTechniqueId: c.byTechniqueId,
            name: c.name,
            howToAvoid: avoid,
            counterHow: existing?.counterHow ?? null,
            source: 'guide',
          });
        }
      }
    }

    if (defense) {
      for (const c of defense.counters) {
        const linkedName = c.linkedGuide?.name ?? c.name;
        const key =
          c.byTechniqueId !== null
            ? `id:${c.byTechniqueId}`
            : `name:${normalizeCounterName(linkedName)}`;
        const counterHow = c.how.trim() || null;
        const existing = merged.get(key);
        if (!existing) {
          merged.set(key, {
            byTechniqueId: c.byTechniqueId,
            name: c.name,
            howToAvoid: null,
            counterHow,
            source: 'defense',
          });
        } else if (existing.counterHow === null && counterHow !== null) {
          existing.counterHow = counterHow;
        }
      }
    }

    const list = [...merged.values()];
    if (list.length > 0) {
      counteredByTech.set(techId, list);
      for (const edge of list) {
        if (edge.byTechniqueId === null) continue;
        const rev = reverseCountersByTech.get(edge.byTechniqueId) ?? [];
        if (!rev.some((r) => r.againstTechniqueId === techId)) {
          rev.push({
            againstTechniqueId: techId,
            howToAvoid: edge.howToAvoid,
            counterHow: edge.counterHow ?? null,
          });
          reverseCountersByTech.set(edge.byTechniqueId, rev);
        }
      }
    }
  }

  // 3. 전체 기술에 대한 TechniqueFlow 맵 구성
  const flows = new Map<string, TechniqueFlow>();
  for (const tech of TECHNIQUES) {
    const incomingCombinations = incomingByTech.get(tech.id) ?? [];
    const outgoingCombinations = outgoingByTech.get(tech.id) ?? [];
    const counteredBy = counteredByTech.get(tech.id) ?? [];
    const countersOthers = reverseCountersByTech.get(tech.id) ?? [];
    const hasDefenseGuide = defenseFor(tech.id) !== undefined;
    const totalEdges =
      incomingCombinations.length +
      outgoingCombinations.length +
      counteredBy.length +
      countersOthers.length;

    flows.set(tech.id, {
      techniqueId: tech.id,
      incomingCombinations,
      outgoingCombinations,
      counteredBy,
      countersOthers,
      hasDefenseGuide,
      totalEdges,
    });
  }

  return { flows, directedPairs };
}

const GRAPH = buildGraphIndex();

const EMPTY_FLOW = (techniqueId: string): TechniqueFlow => ({
  techniqueId,
  incomingCombinations: [],
  outgoingCombinations: [],
  counteredBy: [],
  countersOthers: [],
  hasDefenseGuide: false,
  totalEdges: 0,
});

/** 특정 기술의 연결(들어오는·이어지는)·되치기(당하는·되받아치는) 흐름을 반환한다. */
export function flowFor(techniqueId: string): TechniqueFlow {
  return GRAPH.flows.get(techniqueId) ?? EMPTY_FLOW(techniqueId);
}

const CACHED_HUBS: FlowHub[] = [...GRAPH.flows.values()]
  .filter((f) => f.totalEdges > 0)
  .map((f) => ({
    techniqueId: f.techniqueId,
    outgoingCount: f.outgoingCombinations.length,
    incomingCount: f.incomingCombinations.length,
    counterCount: f.counteredBy.length + f.countersOthers.length,
    totalEdges: f.totalEdges,
  }))
  .sort((a, b) => {
    if (b.totalEdges !== a.totalEdges) return b.totalEdges - a.totalEdges;
    if (b.outgoingCount !== a.outgoingCount) return b.outgoingCount - a.outgoingCount;
    const nameA = byId(a.techniqueId)?.ko ?? a.techniqueId;
    const nameB = byId(b.techniqueId)?.ko ?? b.techniqueId;
    return nameA.localeCompare(nameB, 'ko');
  });

/** 연결·되치기 관계가 1개 이상 있는 기술 허브 목록을 연결 수 내림차순으로 반환한다. */
export function flowHubs(): FlowHub[] {
  return CACHED_HUBS;
}

const CANDIDATE_CHAINS: readonly FlowChain[] = [
  {
    id: 'standing-to-pin',
    title: '메치기에서 누르기 전환까지',
    subtitle: '허리채기부터 위누르기까지 이어지는 5단계 연속 흐름',
    techniqueIds: [
      'tsurikomi-goshi',
      'o-uchi-gari',
      'o-soto-gari',
      'kesa-gatame',
      'yoko-shiho-gatame',
      'kami-shiho-gatame',
    ],
  },
  {
    id: 'front-back-seoi',
    title: '앞·뒤 방향 전환 업어치기',
    subtitle: '허리채기 → 안다리후리기 위협 뒤 앞으로 업어치기',
    techniqueIds: ['tsurikomi-goshi', 'o-uchi-gari', 'seoi-nage'],
  },
  {
    id: 'front-back-tai-otoshi',
    title: '앞·뒤 방향 전환 빗당겨치기',
    subtitle: '허리채기 → 안다리후리기 뒤 앞으로 빗당겨치기',
    techniqueIds: ['tsurikomi-goshi', 'o-uchi-gari', 'tai-otoshi'],
  },
  {
    id: 'kouchi-to-pins',
    title: '안뒤축후리기에서 누르기 연결',
    subtitle: '발기술로 넘긴 뒤 가로누르기 → 위누르기로 굳히기',
    techniqueIds: ['ko-uchi-gari', 'yoko-shiho-gatame', 'kami-shiho-gatame'],
  },
];

function isVerifiedChain(techniqueIds: readonly string[]): boolean {
  if (techniqueIds.length < 2) return false;
  for (let i = 0; i < techniqueIds.length - 1; i += 1) {
    const pair = `${techniqueIds[i]}->${techniqueIds[i + 1]}`;
    if (!GRAPH.directedPairs.has(pair)) return false;
  }
  return true;
}

const VERIFIED_CHAINS: FlowChain[] = CANDIDATE_CHAINS.filter((c) =>
  isVerifiedChain(c.techniqueIds),
);

/** 검증된 단방향 연결 간선으로만 구성된 대표 연속 흐름 목록을 반환한다. */
export function featuredChains(): FlowChain[] {
  return VERIFIED_CHAINS;
}

/**
 * 기술 페이지 한 장의 표시 모델. 글은 모두 judo-app 데이터에서 온다(복사·수정하지 않는다).
 * 이 파일은 고르고 순서를 정하고, 앱과 같은 표시 규칙(괄호 속 한자 숨기기, 용어 표시)만 적용한다.
 * 빈 칸은 모델에서 빠진다: 페이지는 있는 것만 그린다.
 */
import { CATEGORY_LABEL, TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { categoryMetaOf } from '@/data/categories';
import {
  GUIDE_FILE,
  collectSources,
  guideFor,
  guideSourceIds,
  sourceShortName,
  splitUkeStages,
} from '@/data/technique-guides';
import { defenseFor, defenseSources } from '@/data/defense-guides';
import { confusableOf, orderedFor } from '@/data/confusables';
import { TERMS } from '@/data/terms';
import type { Term } from '@/data/glossary-types';
import type { GuideSource, PublicSource } from '@/data/guide-types';
import { createTermMarker, glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { isGrappleLock } from '@/lib/safety-card';
import { resolveSources } from '@/lib/source-links';
import {
  firstPlayStart,
  formatVideoTime,
  introSkipFor,
  markDisplayLabel,
  marksFor,
  stepMarkForText,
  youtubeWatchUrl,
} from '@/data/video-scenes';
import type { Technique, TechniqueGroup } from '@/types';

// ── 글 조각 ──

/** 그냥 글이거나, 용어 풀이를 여는 낱말 */
export type Segment = string | { termId: string; shown: string };
export type Rich = Segment[];

/** 한 섹션(칸)마다 새 표시기: 용어마다 그 칸에서 처음 나온 곳만 표시한다(앱 「자세히」 규칙) */
function sectionMarker(used: Set<string>) {
  const mark = createTermMarker(TERMS);
  return (text: string): Rich =>
    mark(hideHanjaInParens(text)).map((seg) => {
      if (typeof seg === 'string') return seg;
      used.add(seg.term.id);
      return { termId: seg.term.id, shown: seg.shown };
    });
}

export function plain(rich: Rich): string {
  return rich.map((s) => (typeof s === 'string' ? s : s.shown)).join('');
}

// ── 출처 ──

export interface SourceRef {
  n: number;
  anchor: string;
  label: string;
}

export interface SourceEntry extends SourceRef {
  title: string;
  publisher: string;
  /** 열 주소: 한글·일본어·괄호를 안전하게 인코딩하고, 확인한 PDF 쪽이면 `#page=N`을 붙인 것(앱 lib/source-links) */
  url: string;
  /** 확인한 PDF 쪽 표기. 예: '191쪽' */
  pageLabel?: string;
  accessed: string;
  kind: PublicSource['kind'];
}

// ── 모델 ──

export interface VideoMarkView {
  at: number;
  time: string;
  label: string;
  kind: 'scene' | 'step';
}

export interface VideoView {
  playerId: string;
  videoId: string;
  start: number;
  watchUrl: string;
  marks: VideoMarkView[];
  label: string;
}

export interface StepView {
  head: string | null;
  body: Rich;
  mark: VideoMarkView | null;
}

export interface TechniquePage {
  id: string;
  path: string;
  ko: string;
  jp: string;
  kanji: string;
  romaji: string;
  english: string | null;
  group: TechniqueGroup;
  categoryLabel: string;
  categoryKanji: string | null;
  isCore: boolean;
  isForbidden: boolean;
  isLock: boolean;
  nameNote: Rich | null;
  glance: Rich | null;
  summary: Rich | null;
  meta: { title: string; description: string; ogAlt: string };
  video: VideoView | null;
  escapeVideo: VideoView | null;
  safety: {
    level: 'high' | 'normal';
    ukeStages: Rich[];
    ukeNotes: Rich[];
    tori: Rich[];
    refs: SourceRef[];
  } | null;
  kuzushi: Rich | null;
  cue: { phrase: string; detail: Rich; refs: SourceRef[] } | null;
  steps: StepView[];
  entryRefs: SourceRef[];
  keyPoints: Rich[];
  mistakes: { mistake: Rich; fix: Rich | null; refs: SourceRef[] }[];
  situations: { when: Rich; why: Rich | null; refs: SourceRef[] }[];
  drills: { name: string; how: Rich; where: string; safety: Rich | null; refs: SourceRef[] }[];
  combinations: { title: string; href: string | null; how: Rich; refs: SourceRef[] }[];
  counters: { title: string; href: string | null; howToAvoid: Rich | null; refs: SourceRef[] }[];
  defense: {
    signals: { signal: string; unconfirmed: boolean; detail: Rich; refs: SourceRef[] }[];
    moves: { how: Rich; caution: Rich | null; refs: SourceRef[] }[];
    ukemi: Rich[];
    ukemiRefs: SourceRef[];
  } | null;
  confusable: {
    others: { id: string; ko: string; href: string }[];
    differences: { text: Rich; refs: SourceRef[] }[];
  } | null;
  askInstructor: string[];
  sources: SourceEntry[];
  terms: Term[];
  hasGuide: boolean;
}

export const techniquePath = (id: string) => `/techniques/${id}/`;

/** 가이드 meta.conventions 첫 줄(오른쪽 맞잡기 기준)을 독자용 해요체로. 뜻은 그대로다 */
export const CONVENTION_NOTE = '모든 설명은 오른쪽 맞잡기 기준이에요. 왼쪽으로 잡으면 좌우를 바꿔 읽어요.';

/** 가이드 status 「조사됨」 + 사범님 검수 전, 읽는 사람에게 하는 말로 */
export function statusNote(status: string | undefined): string | null {
  if (status === undefined) return null;
  if (status.startsWith('조사됨')) return '공개 자료를 조사해 정리했어요. 아직 사범님 검수 전이에요.';
  return null;
}

function video(playerId: string, videoId: string, label: string, withMarks: boolean): VideoView {
  const start = Math.floor(firstPlayStart(introSkipFor(videoId), true));
  const { steps, scenes } = marksFor(videoId);
  const marks = withMarks
    ? [...scenes, ...steps]
        .sort((a, b) => a.at - b.at)
        .map((m) => ({
          at: m.at,
          time: formatVideoTime(m.at),
          label: markDisplayLabel(m.label),
          kind: m.kind,
        }))
    : [];
  return { playerId, videoId, start, watchUrl: youtubeWatchUrl(videoId, start), marks, label };
}

/** 기초 영상(낙법·예법·기본 움직임). 기술 영상과 같은 시작 시각 규칙 */
export function fundamentalVideo(id: string, videoId: string): VideoView {
  return video(`player-${id}`, videoId, '강도관 시연 영상', true);
}

/** 받침 있으면 「을」, 없으면 「를」 */
function objectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 !== 0 ? '을' : '를';
}

function stepHead(text: string): { head: string | null; body: string } {
  const colon = text.indexOf(':');
  if (colon > 0 && colon <= 14) return { head: text.slice(0, colon), body: text.slice(colon + 1).trim() };
  return { head: null, body: text };
}

export function buildTechniquePage(technique: Technique): TechniquePage {
  const guide = guideFor(technique.id);
  const defense = defenseFor(technique.id);
  const group = groupOf(technique.category);
  const usedTerms = new Set<string>();

  // 출처 번호: 가이드 → 방어 가이드 순으로 처음 나온 차례. 사범님 지도 출처는 아직 0개라 공개 자료만
  const defenseIds = defense
    ? [
        ...defense.signals.flatMap((x) => x.sourceIds),
        ...defense.defenses.flatMap((x) => x.sourceIds),
        ...(defense.safety.ukemiWhen.length > 0 ? defense.safety.sourceIds : []),
      ]
    : [];
  const confusable = confusableOf(technique.id);
  const confusableIds = confusable?.differences.flatMap((d) => d.sourceIds) ?? [];
  const sourceList: GuideSource[] = [];
  const seen = new Set<string>();
  const pushSources = (list: GuideSource[]) => {
    for (const s of list) {
      if (s.kind === 'instructor' || seen.has(s.id)) continue;
      seen.add(s.id);
      sourceList.push(s);
    }
  };
  if (guide) pushSources(collectSources(guideSourceIds(guide)));
  pushSources(defenseSources(defenseIds));
  pushSources(collectSources(confusableIds));

  const sources: SourceEntry[] = sourceList
    .filter((s): s is PublicSource => s.kind !== 'instructor')
    .map((s, i) => {
      // 주소 인코딩과 PDF 쪽은 앱과 같은 함수로(쪽은 이 기술에서 확인한 것만)
      const resolved = resolveSources([s.id], { techniqueId: technique.id })[0];
      return {
        n: i + 1,
        anchor: `source-${s.id}`,
        label: sourceShortName(s),
        title: s.title,
        publisher: s.publisher,
        url: resolved?.url ?? s.url,
        ...(resolved?.pageLabel ? { pageLabel: resolved.pageLabel } : {}),
        accessed: s.accessed,
        kind: s.kind,
      };
    });
  const byAnchor = new Map(sources.map((s) => [s.anchor.slice('source-'.length), s]));
  const refs = (ids: string[]): SourceRef[] =>
    [...new Set(ids)]
      .map((id) => byAnchor.get(id))
      .filter((s): s is SourceEntry => s !== undefined)
      .sort((a, b) => a.n - b.n)
      .map(({ n, anchor, label }) => ({ n, anchor, label }));

  const head = sectionMarker(usedTerms);
  const glanceText = guide?.glance ?? glanceFromTechnique(technique);
  // 가이드가 있으면 출처가 있는 요약을, 없으면 앱처럼 기술 설명을
  const summaryText = guide?.summary ?? technique.description;
  const glance = glanceText ? head(glanceText) : null;
  const summary = summaryText ? head(summaryText) : null;

  // 영상
  const mainVideo = technique.videoId
    ? video(`player-${technique.id}`, technique.videoId, '강도관 시연 영상', true)
    : null;
  const escapeVideo = technique.escapeVideoId
    ? video(`player-${technique.id}-escape`, technique.escapeVideoId, '누르기에서 빠져나오는 법 영상', false)
    : null;

  // 단계: 가이드 단계, 없으면 기술 DB 표준 단계. 영상 단계 시각은 앱처럼 머리말로 찾고 한 번만 쓴다
  const stepTexts = guide?.entry.steps ?? technique.steps;
  const stepsMarker = sectionMarker(usedTerms);
  const usedMarks = new Set<string>();
  const videoSteps = technique.videoId ? marksFor(technique.videoId).steps : [];
  const steps: StepView[] = technique.isForbidden
    ? []
    : stepTexts.map((text) => {
        const { head: h, body } = stepHead(text);
        const m = stepMarkForText(videoSteps, text);
        let mark: VideoMarkView | null = null;
        if (m && !usedMarks.has(`${m.label}@${m.at}`)) {
          usedMarks.add(`${m.label}@${m.at}`);
          mark = { at: m.at, time: formatVideoTime(m.at), label: m.label, kind: 'step' };
        }
        return { head: h, body: stepsMarker(body), mark };
      });

  // 무너뜨리기 방향: 첫 단계가 이미 무너뜨리기면 앱처럼 따로 두지 않는다
  const kuzushiText = guide?.entry.kuzushi ?? null;
  const kuzushi =
    kuzushiText && !technique.isForbidden && !(stepTexts[0] ?? '').startsWith('무너뜨리기')
      ? stepsMarker(kuzushiText)
      : null;

  const kpMarker = sectionMarker(usedTerms);
  const keyPoints = (guide?.entry.keyPoints ?? []).map(kpMarker);

  const cue = guide?.cue
    ? { phrase: guide.cue.phrase, detail: sectionMarker(usedTerms)(guide.cue.detail), refs: refs(guide.cue.sourceIds) }
    : null;

  // 안전: 두 쪽 모두 전부. 받는 쪽의 「N단계:」 줄은 순서 목록으로
  let safety: TechniquePage['safety'] = null;
  if (guide && (guide.safety.forUke.length > 0 || guide.safety.forTori.length > 0)) {
    const sm = sectionMarker(usedTerms);
    const { stages, notes } = splitUkeStages(guide.safety.forUke);
    safety = {
      level: guide.safety.level,
      ukeStages: stages.map(sm),
      ukeNotes: notes.map(sm),
      tori: guide.safety.forTori.map(sm),
      refs: refs(guide.safety.sourceIds),
    };
  }

  const mm = sectionMarker(usedTerms);
  const mistakes = guide
    ? guide.mistakes.map((m) => ({ mistake: mm(m.mistake), fix: m.fix ? mm(m.fix) : null, refs: refs(m.sourceIds) }))
    : technique.mistakes.map((m) => ({ mistake: mm(m), fix: null, refs: [] as SourceRef[] }));

  const sit = sectionMarker(usedTerms);
  const situations = (guide?.situations ?? []).map((s) => ({
    when: sit(s.when),
    why: s.why ? sit(s.why) : null,
    refs: refs(s.sourceIds),
  }));

  const dm = sectionMarker(usedTerms);
  const drills = (guide?.soloDrills ?? []).map((d) => ({
    name: hideHanjaInParens(d.name),
    how: dm(d.how),
    where: d.where,
    safety: d.safety ? dm(d.safety) : null,
    refs: refs(d.sourceIds),
  }));

  const lm = sectionMarker(usedTerms);
  const combinations = (guide?.combinations ?? []).map((c) => {
    const target = byId(c.toTechniqueId);
    // 이름에 이미 「A → B」가 있으면 그대로(앱과 같은 규칙)
    const title = c.name.includes('→')
      ? c.name
      : c.direction === 'to'
        ? `${technique.ko} → ${c.name}`
        : `${c.name} → ${technique.ko}`;
    return {
      title: hideHanjaInParens(title),
      href: target ? techniquePath(target.id) : null,
      how: lm(c.how),
      refs: refs(c.sourceIds),
    };
  });
  const counters = (guide?.counters ?? []).map((c) => {
    const target = c.byTechniqueId ? byId(c.byTechniqueId) : undefined;
    return {
      title: hideHanjaInParens(c.name),
      href: target ? techniquePath(target.id) : null,
      howToAvoid: c.howToAvoid ? lm(c.howToAvoid) : null,
      refs: refs(c.sourceIds),
    };
  });

  let defenseView: TechniquePage['defense'] = null;
  if (defense && (defense.signals.length > 0 || defense.defenses.length > 0 || defense.safety.ukemiWhen.length > 0)) {
    const df = sectionMarker(usedTerms);
    defenseView = {
      signals: defense.signals.map((s) => ({
        signal: hideHanjaInParens(s.signal),
        unconfirmed: s.basis === 'mirrored',
        detail: df(s.detail),
        refs: refs(s.sourceIds),
      })),
      moves: defense.defenses.map((d) => ({
        how: df(d.how),
        caution: d.caution ? df(d.caution) : null,
        refs: refs(d.sourceIds),
      })),
      ukemi: defense.safety.ukemiWhen.map(df),
      ukemiRefs: refs(defense.safety.ukemiWhen.length > 0 ? defense.safety.sourceIds : []),
    };
  }

  let confusableView: TechniquePage['confusable'] = null;
  if (confusable) {
    const cm = sectionMarker(usedTerms);
    confusableView = {
      others: orderedFor(confusable, technique.id)
        .slice(1)
        .map((id) => byId(id))
        .filter((t): t is Technique => t !== undefined)
        .map((t) => ({ id: t.id, ko: t.ko, href: techniquePath(t.id) })),
      differences: confusable.differences.map((d) => ({ text: cm(d.text), refs: refs(d.sourceIds) })),
    };
  }

  // 사범님께 물을 것: 가이드 질문 + 헷갈리는 묶음 질문(앱 「사범님께 물을 것」에 들어가는 글 그대로)
  const askInstructor = [...(guide?.askInstructor ?? []), ...(confusable ? [confusable.ask] : [])];

  const nameNote = technique.nameNote ? sectionMarker(usedTerms)(technique.nameNote) : null;

  const categoryLabel = CATEGORY_LABEL[technique.category];
  const glancePlain = glance ? plain(glance) : null;
  const parts = [
    mainVideo ? '강도관 시연 영상' : null,
    steps.length > 0 ? '동작 단계' : null,
    safety ? '안전 안내' : null,
    combinations.length + counters.length > 0 ? '연결·되치기' : null,
  ].filter((p): p is string => p !== null);
  const description = [
    `${technique.ko}(${technique.jp}, ${technique.romaji}). ${categoryLabel}.`,
    glancePlain ? `${glancePlain}.` : null,
    technique.isForbidden ? '시합에서 금지된 기술이라 참고용으로 정리했어요.' : null,
    parts.length > 0 ? `${parts.join(', ')}${objectParticle(parts[parts.length - 1] as string)} 출처와 함께 정리했어요.` : null,
  ]
    .filter((p): p is string => p !== null)
    .join(' ');

  const meta = {
    title: `${technique.ko} ${technique.romaji}: ${categoryLabel}${technique.isForbidden ? ' (시합 금지, 참고용)' : ''} | JudoKit`,
    description,
    ogAlt: `${technique.ko} (${technique.romaji}), ${categoryLabel}`,
  };

  return {
    id: technique.id,
    path: techniquePath(technique.id),
    ko: technique.ko,
    jp: technique.jp,
    kanji: technique.kanji,
    romaji: technique.romaji,
    english: technique.english ?? null,
    group,
    categoryLabel,
    categoryKanji: categoryMetaOf(technique.category)?.kanji ?? null,
    isCore: technique.isCore === true,
    isForbidden: technique.isForbidden === true,
    isLock: isGrappleLock(technique),
    nameNote,
    glance,
    summary,
    meta,
    video: mainVideo,
    escapeVideo,
    safety,
    kuzushi,
    cue,
    steps,
    entryRefs: refs(guide?.entry.sourceIds ?? []),
    keyPoints,
    mistakes,
    situations,
    drills,
    combinations,
    counters,
    defense: defenseView,
    confusable: confusableView,
    askInstructor,
    sources,
    terms: TERMS.filter((t) => usedTerms.has(t.id)),
    hasGuide: guide !== undefined,
  };
}

export const ALL_TECHNIQUES: readonly Technique[] = TECHNIQUES;
export const GUIDE_STATUS = (id: string) => guideFor(id)?.status;
export const GUIDE_ACCESSED_RANGE = GUIDE_FILE.meta.accessed;

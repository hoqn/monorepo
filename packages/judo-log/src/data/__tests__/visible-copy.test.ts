/**
 * 화면에 보이는 자료 문장의 두 규칙(2026-12-12).
 * 1. 기술 ID(`ippon-seoi-nage` 꼴)가 그대로 나오지 않는다. 기술은 한국어 이름으로 쓴다.
 * 2. 가이드·막는 법의 설명 문장은 평서체(-다, -었다, -한다)로 끝나지 않는다. 해요체로 쓴다.
 * 3. 내부 필드 이름(`nameNote` 같은 camelCase)이 나오지 않는다.
 * 4. 편집용 메모(「출처 부족으로 비움」, 「설명 속 묘사라 …」 같은 자료·작성 과정 이야기)가 나오지 않는다(2026-12-15 Z씨 결정).
 *    출처가 없거나 가르치는 문장이 아니면 그 칸을 빈 글로 두고 화면이 감춘다. 까닭은 .md의 「화면 칸은 비움(작성 메모: …)」와 `gaps`에.
 * 5. 출처끼리 다른 말을 본문에 나란히 적지 않는다(「(IJF는 '뒤 또는 오른쪽 뒤', 강도관 정의는 '뒤')」 꼴, 같은 날 Z씨 결정).
 *    본문은 한 가지로 쓰고 다른 말은 technique-guides.md 5장에 둔다.
 *
 * 고치는 곳은 원본 JSON(`docs/content/*.json`)이다. 화면은 문장을 바꾸지 않는다(HANDOFF 4장).
 * 따옴표 안('…', 「…」, "…")은 출처를 옮긴 인용이라 말투를 보지 않는다.
 */
import { describe, expect, it } from 'vitest';
import { GUIDE_FILE } from '../technique-guides';
import { DEFENSE_FILE } from '../defense-guides';
import { TECHNIQUES } from '../techniques';
import { TERMS } from '../terms';
import { FUNDAMENTALS } from '../fundamentals';
import { createSeedCards } from '../seed-cards';

type Line = [where: string, text: string];

/** 상세 화면 가이드(`Guide.tsx`)가 보여 주는 칸. 질문(askInstructor)·gaps·status는 화면 문장이 아니거나 따로 검사한다 */
function techniqueGuideLines(): Line[] {
  const out: Line[] = [];
  for (const g of GUIDE_FILE.guides) {
    const add = (key: string, text: string | null | undefined) => {
      if (typeof text === 'string') out.push([`technique-guides ${g.techniqueId}.${key}`, text]);
    };
    add('summary', g.summary);
    add('glance', g.glance);
    g.safety.forUke.forEach((s, i) => add(`safety.forUke[${i}]`, s));
    g.safety.forTori.forEach((s, i) => add(`safety.forTori[${i}]`, s));
    add('entry.kuzushi', g.entry.kuzushi);
    g.entry.steps.forEach((s, i) => add(`entry.steps[${i}]`, s));
    g.entry.keyPoints.forEach((s, i) => add(`entry.keyPoints[${i}]`, s));
    add('cue.phrase', g.cue?.phrase);
    add('cue.detail', g.cue?.detail);
    g.triggers.forEach((t, i) => (add(`triggers[${i}].phrase`, t.phrase), add(`triggers[${i}].detail`, t.detail)));
    g.situations.forEach((t, i) => (add(`situations[${i}].when`, t.when), add(`situations[${i}].why`, t.why)));
    g.combinations.forEach((t, i) => (add(`combinations[${i}].name`, t.name), add(`combinations[${i}].how`, t.how)));
    g.counters.forEach((t, i) => (add(`counters[${i}].name`, t.name), add(`counters[${i}].howToAvoid`, t.howToAvoid)));
    g.mistakes.forEach((t, i) => (add(`mistakes[${i}].mistake`, t.mistake), add(`mistakes[${i}].fix`, t.fix)));
    g.soloDrills.forEach(
      (t, i) => (add(`soloDrills[${i}].name`, t.name), add(`soloDrills[${i}].how`, t.how), add(`soloDrills[${i}].safety`, t.safety)),
    );
  }
  return out;
}

/** 막는 법(`DefenseNotes.tsx`)과 계획 만들기(`PlanBuilder.tsx`)가 보여 주는 칸 */
function defenseGuideLines(): Line[] {
  const out: Line[] = [];
  for (const g of DEFENSE_FILE.guides) {
    const add = (key: string, text: string | null | undefined) => {
      if (typeof text === 'string') out.push([`defense-guides ${g.techniqueId}.${key}`, text]);
    };
    g.signals.forEach((s, i) => (add(`signals[${i}].signal`, s.signal), add(`signals[${i}].detail`, s.detail)));
    g.defenses.forEach((d, i) => (add(`defenses[${i}].how`, d.how), add(`defenses[${i}].caution`, d.caution)));
    g.followUpsAgainstMe.forEach((f, i) => (add(`followUpsAgainstMe[${i}].name`, f.name), add(`followUpsAgainstMe[${i}].note`, f.note)));
    g.counters.forEach((c, i) => (add(`counters[${i}].name`, c.name), add(`counters[${i}].how`, c.how)));
    for (const key of ['injuryPatterns', 'ukemiWhen', 'beginnerLimits'] as const) {
      g.safety[key].forEach((s, i) => add(`safety.${key}[${i}]`, s));
    }
    g.defenseTriggers.forEach((t, i) => (add(`defenseTriggers[${i}].phrase`, t.phrase), add(`defenseTriggers[${i}].detail`, t.detail)));
    add('defenseCue.phrase', g.defenseCue?.phrase);
    add('defenseCue.detail', g.defenseCue?.detail);
  }
  DEFENSE_FILE.common.forEach((c) => {
    out.push([`defense-guides common.${c.id}.topic`, c.topic], [`defense-guides common.${c.id}.rule`, c.rule]);
    if (c.phrase !== null) out.push([`defense-guides common.${c.id}.phrase`, c.phrase]);
  });
  return out;
}

/** 기술 DB·용어·기본기·기본 카드에서 화면에 보이는 글(로마자 표기 칸은 이름이라 뺀다) */
function otherLines(): Line[] {
  const out: Line[] = [];
  for (const t of TECHNIQUES) {
    out.push([`techniques ${t.id}.ko`, t.ko]);
    if (t.description !== undefined) out.push([`techniques ${t.id}.description`, t.description]);
    if (t.nameNote !== undefined) out.push([`techniques ${t.id}.nameNote`, t.nameNote]);
    t.steps.forEach((s, i) => out.push([`techniques ${t.id}.steps[${i}]`, s]));
    t.mistakes.forEach((s, i) => out.push([`techniques ${t.id}.mistakes[${i}]`, s]));
  }
  for (const t of TERMS) out.push([`terms ${t.id}.short`, t.shortDefinition], [`terms ${t.id}.long`, t.longDefinition]);
  for (const f of FUNDAMENTALS) {
    out.push([`fundamentals ${f.id}.description`, f.description]);
    (f.tips ?? []).forEach((s, i) => out.push([`fundamentals ${f.id}.tips[${i}]`, s]));
  }
  for (const c of createSeedCards('2026-01-01', (d) => d)) {
    out.push([`seed-cards ${c.id}.front`, c.front]);
    if (c.back !== undefined) out.push([`seed-cards ${c.id}.back`, c.back]);
  }
  return out;
}

const guideLines = [...techniqueGuideLines(), ...defenseGuideLines()];

/** 소문자-하이픈 낱말(기술 ID 꼴). 앞뒤가 영문자·하이픈이면 이름 표기(Seoi-nage 등)의 일부라 세지 않는다 */
const ID_FORM = /(?<![A-Za-z-])[a-z]+(?:-[a-z]+)+(?![A-Za-z-])/g;

/**
 * 문장 끝 평서체. 「…다」 뒤에 (괄호 근거)가 붙을 수 있고, 그 뒤가 문장 끝(마침표·콜론·쌍점·글 끝)이나
 * 다음 항목 표시(① …, / …)다. 「보다」·「마다」는 조사라 뺀다.
 */
const PLAIN_END = /[가-힣]*다(?=\s*(?:\([^()]*\))?\s*(?:[.:;]|\s\/|\s*[①-⑩]|$))/g;
const PARTICLE = /(보|마)다$/;
const QUOTED = /'[^']*'|「[^」]*」|"[^"]*"|‘[^’]*’|“[^”]*”/g;

/** camelCase 낱말(내부 필드 이름 꼴). 영문 이름 표기(Seoi-nage, IJF)는 대문자로 시작해 걸리지 않는다 */
const FIELD_FORM = /(?<![A-Za-z])[a-z]+[A-Z][A-Za-z]*/g;

/** 일부러 남겨 두는 것. `어디: 낱말` 꼴. 지금은 없다. 더할 때는 이유를 주석으로 단다 */
const ID_FORM_ALLOWED: string[] = [];
const META_NOTE_ALLOWED: string[] = [];

/**
 * 편집용 메모 꼴. 「강도관 설명은 ~하라고 해요」처럼 출처를 밝혀 가르치는 문장은 괜찮고,
 * 자료가 무엇을 말하지 않는지·어디에 묘사됐는지·왜 비웠는지 같은 작성 과정 이야기를 막는다.
 */
const META_NOTE =
  /출처|비움|비웠|묘사|설명 속|의 전제|공통 전제|공통 조건|모든 출처|[두세] 출처|뽑지 않|근거는 아니|문장은 아니|까지만 말해요|대비법은 없|다루지 않|뒤집어 읽/g;

const SOURCE_NAME = 'IJF|강도관|문부과학성|도쿄도|전일본유도연맹|영국유도협회|이와테현|가노';
/** 괄호 속에 출처 이름이 든 것: 「(IJF는 앞 또는 뒤)」, 「(강도관)」 */
const SOURCE_PAREN = new RegExp(`\\([^()]*(?:${SOURCE_NAME})[^()]*\\)`, 'g');
/** 한 문장에서 두 출처를 「A는 …, B는 …」으로 맞대는 것 */
const SOURCE_TOPIC = new RegExp(`(?:${SOURCE_NAME})(?:[가-힣 ]{0,6}?)(?:은|는) `, 'g');
function sourceContrasts(text: string): string[] {
  const parens = text.match(SOURCE_PAREN) ?? [];
  const contrasts = text
    .replace(SOURCE_PAREN, '')
    .split(/(?<=[.요])\s/)
    .filter((sentence) => new Set((sentence.match(SOURCE_TOPIC) ?? []).map((m) => m.match(new RegExp(SOURCE_NAME))![0])).size >= 2);
  return [...parens, ...contrasts];
}

/**
 * 출처 이름으로 시작하거나 출처 이름을 주어로 쓴 문장(「강도관 설명은 …」, 「IJF는 …」, 「이와테현 교원 연수 자료의 짝 연습이 …」,
 * 「문부과학성 교본의 단원 계획 예시.」). 출처 이름은 빼고 가르치는 내용만 쓴다(2026-12-15 Z씨 결정). 출처는 출처 칸에 있다.
 * 연구 결과(「측정 연구에서는 …」)는 표본·조건이 뜻의 일부라 막지 않는다(try3-cleanup-report.md 8장).
 */
const SOURCE_WORD = `${SOURCE_NAME}|학습지도요령|교본|연수 자료|연맹`;
const SOURCE_LEAD = new RegExp(`^(?:[가-힣]+ )?(?:${SOURCE_WORD})`);
const SOURCE_SUBJECT = new RegExp(`(?:${SOURCE_WORD})(?:[가-힣 ]{0,8}?)(?:은|는|이|가|에서는) `);
function sourceSubjects(text: string): string[] {
  return text
    .replace(QUOTED, '“”')
    .split(/(?<=[.요])\s+/)
    .map((s) => s.trim())
    .filter((s) => SOURCE_LEAD.test(s) || SOURCE_SUBJECT.test(s));
}
/** 일부러 남긴 것. 뜻이 바뀌어 그대로 둔다(try3-cleanup-report.md 8장 「그대로 둠」) */
const SOURCE_SUBJECT_ALLOWED: string[] = [
  // 이름 분류가 강도관 기준이라, 빼면 「어디서나 그냥 세오이나게라고 하면 두손업어치기」로 뜻이 넓어진다. 비교 시트 차이 문장(confusables.ts)도 같은 글
  "technique-guides seoi-nage.summary: 강도관에서 그냥 “”라고 하면 두 손으로 잡는 형태(두손업어치기)를 가리켜요.",
  // 사고 집계의 범위(일본 연맹 집계)가 뜻의 일부라, 빼면 「어디서나 가장 흔한 원인」이 된다
  'technique-guides uchi-mata.safety.forTori[0]: 전일본유도연맹 집계에서 목 중대 사고의 가장 흔한 원인이고, 자기 기술로 처박힌 사고일수록 장애가 무겁게 남았어요.',
];

/** 막는 법의 `defenseTriggers[].detail`은 화면에 나오지 않는다(계획 칩은 phrase만 쓴다). 작성 메모라 이 검사에서 뺀다 */
const isShownLine = ([where]: Line) => !/defenseTriggers\[\d+\]\.detail$/.test(where);
const PLAIN_END_ALLOWED: string[] = [];
const FIELD_FORM_ALLOWED: string[] = [];

function plainEndings(text: string): string[] {
  return [...text.replace(QUOTED, '“”').matchAll(PLAIN_END)].map((m) => m[0]).filter((w) => w !== '다' && !PARTICLE.test(w));
}

describe('화면에 보이는 자료 문장', () => {
  it('가이드·막는 법 문장을 빠짐없이 모은다(칸이 빠지면 숫자가 줄어든다)', () => {
    expect(techniqueGuideLines().length).toBeGreaterThan(450);
    expect(defenseGuideLines().length).toBeGreaterThan(100);
  });

  it('기술 ID 꼴이 그대로 나오지 않는다(기술은 한국어 이름으로)', () => {
    const found = guideLines.flatMap(([where, text]) => (text.match(ID_FORM) ?? []).map((id) => `${where}: ${id}`));
    expect(found.filter((f) => !ID_FORM_ALLOWED.includes(f))).toEqual([]);
  });

  it('기술 DB·용어·기본기·기본 카드 글에도 기술 ID가 없다', () => {
    const ids = new Set(TECHNIQUES.map((t) => t.id));
    const found = otherLines().flatMap(([where, text]) =>
      (text.match(ID_FORM) ?? []).filter((w) => ids.has(w)).map((id) => `${where}: ${id}`),
    );
    expect(found.filter((f) => !ID_FORM_ALLOWED.includes(f))).toEqual([]);
  });

  it('가이드·막는 법 문장은 평서체로 끝나지 않는다(따옴표 안 인용은 그대로)', () => {
    const found = guideLines.flatMap(([where, text]) => plainEndings(text).map((w) => `${where}: ${w}`));
    expect(found.filter((f) => !PLAIN_END_ALLOWED.includes(f))).toEqual([]);
  });

  it('내부 필드 이름(camelCase)이 나오지 않는다', () => {
    const found = [...guideLines, ...otherLines()].flatMap(([where, text]) =>
      (text.match(FIELD_FORM) ?? []).map((w) => `${where}: ${w}`),
    );
    expect(found.filter((f) => !FIELD_FORM_ALLOWED.includes(f))).toEqual([]);
  });

  it('편집용 메모(출처 부족으로 비움·설명 속 묘사 등)가 화면 칸에 없다', () => {
    const found = guideLines
      .filter(isShownLine)
      .flatMap(([where, text]) => (text.match(META_NOTE) ?? []).map((w) => `${where}: ${w}`));
    expect(found.filter((f) => !META_NOTE_ALLOWED.includes(f))).toEqual([]);
  });

  it('출처끼리 다른 말을 본문에 괄호나 「A는 …, B는 …」로 나란히 적지 않는다(다른 말은 .md 5장)', () => {
    const found = guideLines
      .filter(isShownLine)
      .flatMap(([where, text]) => sourceContrasts(text).map((w) => `${where}: ${w}`));
    expect(found).toEqual([]);
  });

  it('출처 이름으로 시작하거나 출처 이름을 주어로 쓴 문장이 없다(출처는 출처 칸에)', () => {
    const found = guideLines
      .filter(isShownLine)
      .flatMap(([where, text]) => sourceSubjects(text).map((s) => `${where}: ${s}`));
    expect(found.filter((f) => !SOURCE_SUBJECT_ALLOWED.includes(f))).toEqual([]);
    // 남겨 둔 문장이 고쳐져 없어지면 목록에서도 지운다
    expect(SOURCE_SUBJECT_ALLOWED.filter((a) => !found.includes(a))).toEqual([]);
  });

  it('검사 자체가 잡아야 할 것을 잡는다', () => {
    expect(sourceSubjects('강도관 설명은 살짝 뒤로 물러나며 당기라고 해요.')).toHaveLength(1);
    expect(sourceSubjects('IJF 설명이 이 상태를 만든 뒤 후리라고 해요.')).toHaveLength(1);
    expect(sourceSubjects('이와테현 교원 연수 자료의 짝 연습이 이 순간에 걸기 동작을 시작하도록 짜여 있어요.')).toHaveLength(1);
    expect(sourceSubjects('던진 뒤 곧바로 곁누르기로 눌러요. 문부과학성 교본의 단원 계획 예시.')).toEqual(['문부과학성 교본의 단원 계획 예시.']);
    expect(sourceSubjects('허리후리기 다음 단계로 허벅다리걸기를 둬요. 학교 교본은 그래요.')).toEqual(['학교 교본은 그래요.']);
    expect(sourceSubjects('뒤통수를 박을 수 있어요. 문부과학성은 금지하라고 해요.')).toEqual(['문부과학성은 금지하라고 해요.']);
    expect(sourceSubjects('끊어질 수 있다고 연맹 자료가 경고해요.')).toHaveLength(1);
    expect(sourceSubjects('살짝 뒤로 물러나며 당겨요. 측정 연구에서는 끌어당기는 손이 가장 중요했어요.')).toEqual([]);
    expect(sourceSubjects("'강도관 설명은' 같은 인용은 보지 않아요.")).toEqual([]);
    expect(sourceContrasts("오른쪽 뒤 모서리(IJF는 '뒤 또는 오른쪽 뒤', 강도관 정의는 '뒤').")).toEqual([
      "(IJF는 '뒤 또는 오른쪽 뒤', 강도관 정의는 '뒤')",
    ]);
    expect(sourceContrasts('옆깃을 잡아요(강도관). 띠를 잡아요.')).toEqual(['(강도관)']);
    expect(
      sourceContrasts("강도관 정의는 '앞으로 내디뎌 체중을 실을 때 곧바로', IJF는 '앞 또는 뒤로 내디뎌 체중을 실으려는 순간'이라고 해요."),
    ).toHaveLength(1);
    expect(sourceContrasts('IJF 설명은 이 상태를 만든 뒤 깊이 들어가 후리라고 해요.')).toEqual([]);
    expect(sourceContrasts('손목을 잡아요(왼손).')).toEqual([]);
    expect('출처 부족으로 비움. 강도관 설명은 받는 쪽 기준으로만 쓰였어요'.match(META_NOTE)).toEqual(['출처', '비움']);
    expect('되치기 설명 속 묘사라 안뒤축후리기를 가르치려는 문장은 아니에요.'.match(META_NOTE)).toEqual(['설명 속', '묘사', '문장은 아니']);
    expect('IJF·문부과학성 설명의 전제.'.match(META_NOTE)).toEqual(['의 전제']);
    expect('강도관 설명은 살짝 뒤로 물러나며 당기라고 해요.'.match(META_NOTE)).toBeNull();
    expect(isShownLine(['defense-guides ko-uchi-gari.defenseTriggers[0].detail', ''])).toBe(false);
    expect(isShownLine(['defense-guides ko-uchi-gari.signals[0].detail', ''])).toBe(true);
    expect('국내 명칭이 자료마다 갈려 DB에 nameNote가 있고'.match(FIELD_FORM)).toEqual(['nameNote']);
    expect('IJF 설명 · Seoi-nage · YouTube'.match(FIELD_FORM)).toBeNull();
    expect(plainEndings('숙련자와 미숙련자를 가른 차이로 연구가 꼽았다(숙련자 2명·미숙련자 2명).')).toEqual(['꼽았다']);
    expect(plainEndings('① 스스로 낙법으로 들어간다 ② 걸어 봐요.')).toEqual(['들어간다']);
    expect(plainEndings('오른 맞잡기 그대로 오른발로 건다(반대쪽 무릎대돌리기)')).toEqual(['건다']);
    expect(plainEndings("강도관 정의는 '그 다리로 되받아 후린다'까지만 말해요.")).toEqual([]);
    expect(plainEndings('방향보다 순간이 핵심이에요. 자료마다 달라요.')).toEqual([]);
    expect(plainEndings('허리 낮췄다 올리며 두 손으로')).toEqual([]);
    expect('별도 기술(ippon-seoi-nage)이에요.'.match(ID_FORM)).toEqual(['ippon-seoi-nage']);
    expect('Ippon-seoi-nage · 一本背負投'.match(ID_FORM)).toBeNull();
  });
});

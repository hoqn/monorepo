import type { TechniqueCategory, TechniqueGroup } from '@/types';
import { CATEGORY_LABEL, TECHNIQUES } from './techniques';

export interface CategoryMeta {
  slug: TechniqueCategory;
  label: string;
  kanji: string;
  group: TechniqueGroup;
  subtitle: string;
  count: number;
}

const META: Record<TechniqueCategory, { kanji: string; group: TechniqueGroup; subtitle: string }> = {
  'te-waza': { kanji: '手技', group: '메치기', subtitle: '팔과 손으로 무너뜨려 던지기' },
  'koshi-waza': { kanji: '腰技', group: '메치기', subtitle: '허리를 넣어 띄우고 돌리기' },
  'ashi-waza': { kanji: '足技', group: '메치기', subtitle: '발로 후리거나 받쳐 넘기기' },
  'ma-sutemi-waza': { kanji: '真捨身技', group: '메치기', subtitle: '등으로 누우며 앞으로 넘기기' },
  'yoko-sutemi-waza': { kanji: '横捨身技', group: '메치기', subtitle: '옆으로 몸을 던져 무너뜨리기' },
  'osaekomi-waza': { kanji: '抑込技', group: '굳히기', subtitle: '상대의 등을 매트에 붙여 제압하기' },
  'shime-waza': { kanji: '絞技', group: '굳히기', subtitle: '깃이나 팔로 목을 압박하기' },
  'kansetsu-waza': { kanji: '関節技', group: '굳히기', subtitle: '팔꿈치 관절을 꺾거나 비틀기' },
};

export const CATEGORY_ORDER: TechniqueCategory[] = [
  'te-waza',
  'koshi-waza',
  'ashi-waza',
  'ma-sutemi-waza',
  'yoko-sutemi-waza',
  'osaekomi-waza',
  'shime-waza',
  'kansetsu-waza',
];

export const CATEGORIES: CategoryMeta[] = CATEGORY_ORDER.map((slug) => ({
  slug,
  label: CATEGORY_LABEL[slug],
  kanji: META[slug].kanji,
  group: META[slug].group,
  subtitle: META[slug].subtitle,
  count: TECHNIQUES.filter((t) => t.category === slug).length,
}));

export const THROW_CATEGORIES = CATEGORIES.filter((c) => c.group === '메치기');
export const GRAPPLE_CATEGORIES = CATEGORIES.filter((c) => c.group === '굳히기');

export function categoryMetaOf(slug: string): CategoryMeta | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

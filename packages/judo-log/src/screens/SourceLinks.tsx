import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Link } from '@astryxdesign/core/Link';
import { Token } from '@astryxdesign/core/Token';
import type { GuideSource } from '../data/guide-types';
import { sourceShortName } from '../data/technique-guides';

/**
 * 항목 옆 출처. 이름을 누르면 원문이 새 탭으로 열린다.
 * 같은 기관 자료가 여럿이면(문부과학성 문서 두 개 등) 이름은 한 번만 쓰고 뒤에 1·2로 각 문서를 잇는다.
 */
export default function SourceLinks({ sources }: { sources: GuideSource[] }) {
  if (sources.length === 0) return null;
  const groups: Array<{ name: string; list: typeof sources }> = [];
  sources.forEach((s) => {
    const name = sourceShortName(s);
    const group = groups.find((g) => g.name === name);
    if (group === undefined) groups.push({ name, list: [s] });
    else group.list.push(s);
  });
  return (
    <HStack gap={1} wrap="wrap" vAlign="center">
      <Text type="supporting">출처</Text>
      {groups.map((g, i) => (
        <HStack key={g.name} gap={1} vAlign="center">
          {i > 0 ? <Text type="supporting">·</Text> : null}
          {g.list.map((s, j) =>
            s.kind === 'instructor' ? (
              <HStack key={s.id} gap={1} vAlign="center">
                <Token label="사범님 지도" size="sm" color="green" />
                <Text type="supporting">
                  {s.instructor} · {s.date}
                </Text>
              </HStack>
            ) : (
              <Link key={s.id} href={s.url} target="_blank" size="sm" color="secondary" hasUnderline tooltip={s.title}>
                {g.list.length === 1 ? g.name : j === 0 ? `${g.name} 1` : String(j + 1)}
              </Link>
            ),
          )}
        </HStack>
      ))}
    </HStack>
  );
}

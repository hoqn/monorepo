import React, { useMemo } from 'react';
import { Text, type TextProps } from 'react-native';
import { highlightParts } from '@/lib/search-highlight';

interface HighlightTextProps extends TextProps {
  children: string;
  /** 검색어. 맞는 부분만 굵게 (700) 그린다. 밑줄 · 바탕색은 쓰지 않는다 (quiet v7) */
  query?: string;
}

/**
 * 검색 결과 제목: 검색어와 맞는 조각을 굵기로만 드러낸다.
 * 목록 이름은 600이라 700만으로는 차이가 작다: 맞는 곳이 있을 때만 나머지를 500으로 한 단계 내린다.
 */
export function HighlightText({ children, query, ...rest }: HighlightTextProps) {
  const parts = useMemo(() => highlightParts(children, query), [children, query]);
  return (
    <Text {...rest}>
      {parts.map((p, i) =>
        p.match ? (
          <Text key={i} style={{ fontWeight: '700' }}>
            {p.text}
          </Text>
        ) : parts.length > 1 ? (
          <Text key={i} style={{ fontWeight: '500' }}>
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </Text>
  );
}

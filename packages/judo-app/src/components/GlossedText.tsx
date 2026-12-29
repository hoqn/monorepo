import React, { useMemo } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { router } from 'expo-router';
import { splitGlossedSegments } from '@/lib/glance';
import { useThemeColors } from '@/theme/colors';

interface GlossedTextProps {
  text: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  disableLinks?: boolean;
}

/**
 * 괄호 속 한자를 숨기고, 본문 속 검증된 유도 용어를 탭하면 용어 풀이 formSheet를 띄운다.
 */
export function GlossedText({ text, style, numberOfLines, disableLinks = false }: GlossedTextProps) {
  const colors = useThemeColors();
  const segments = useMemo(() => splitGlossedSegments(text), [text]);

  return (
    <Text style={style} numberOfLines={numberOfLines} lineBreakStrategyIOS="hangul-word">
      {segments.map((seg, idx) => {
        if (typeof seg === 'string') return seg;
        if (disableLinks) return seg.shown;
        return (
          <Text
            key={`${seg.term.id}-${idx}`}
            accessibilityRole="link"
            accessibilityHint="용어 풀이 보기"
            // iOS CoreText의 점선 밑줄은 한글 받침을 굵은 점으로 관통하므로 쓰지 않는다.
            // 대신 가는 실선(line 색 헤어라인): 고른 내용 탭의 2pt 먹색 밑줄과 굵기 · 색으로 구분된다.
            style={{
              color: colors.ink,
              fontWeight: '600',
              textDecorationLine: 'underline',
              textDecorationColor: colors.line,
            }}
            onPress={() => router.push(`/term/${seg.term.id}`)}
          >
            {seg.shown}
          </Text>
        );
      })}
    </Text>
  );
}

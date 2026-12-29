import React from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import { APP_NAME } from '@/lib/app-name';
import type { ShareCardDensity, ShareCardModel } from '@/lib/share-card';
import { LIGHT_COLORS, type ThemeColors } from '@/theme/colors';

/** 디자인 기준 폭. 모든 치수는 이 폭의 단위(u)로 적고 실제 폭에 맞춰 늘린다. */
const BASE_W = 360;
/** 4:5 세로 카드 */
export const SHARE_CARD_ASPECT = 5 / 4;
/** 내보내는 이미지 크기 (px) */
export const SHARE_CARD_EXPORT = { width: 1080, height: 1350 } as const;

interface DensitySpec {
  /** 줄 높이 */
  row: number;
  num: number;
  name: number;
  tag: number;
  /** 줄 사이 여백 */
  gap: number;
  /** 세트 이름 글자 크기: 짧은 이름 / 긴 이름 */
  title: number;
  titleLong: number;
}

const DENSITY: Record<ShareCardDensity, DensitySpec> = {
  hero: { row: 40, num: 17, name: 22, tag: 15, gap: 16, title: 34, titleLong: 27 },
  regular: { row: 30, num: 14, name: 18, tag: 12.5, gap: 8, title: 30, titleLong: 24 },
  compact: { row: 18, num: 10, name: 13.5, tag: 10, gap: 2.5, title: 26, titleLong: 21 },
};

/** 이 글자 수를 넘으면 세트 이름을 한 단계 작게 (한글 기준 대략 두 줄을 넘는 길이) */
const LONG_TITLE = 14;

function CardText(props: TextProps) {
  return <Text {...props} allowFontScaling={false} />;
}

interface ComboShareCardProps {
  model: ShareCardModel;
  /** 카드 폭 (pt). 높이는 4:5로 정해진다. */
  width: number;
  /** 시스템 테마와 무관하게 늘 같은 팔레트로 그린다. 기본은 흰 바탕 먹색 글자(LIGHT_COLORS). */
  palette?: ThemeColors;
  /** 캡처용 (react-native-view-shot captureRef) */
  ref?: React.Ref<React.ComponentRef<typeof View>>;
}

/**
 * 연결 세트 공유 카드: 흰 바탕 위 먹색 글자 (quiet v7, 색 없음).
 * 「연결 세트」 → 세트 이름(굵게) → 1 / 2 / 3 번호 줄과 오른쪽 분류 낱말(t2) → 가는 선 아래 JudoKit 이름표와 개수.
 * 영상 프레임 · 썸네일 · 일러스트 · 번호 원은 쓰지 않는다.
 */
export function ComboShareCard({ model, width, palette = LIGHT_COLORS, ref }: ComboShareCardProps) {
  const u = width / BASE_W;
  const base = DENSITY[model.density];
  // 기술이 하나뿐이면 줄 하나가 카드의 주인공이 되도록 한 단계 더 키운다.
  const boost = model.items.length === 1 && model.overflow === 0 ? 1.3 : 1;
  const d = {
    ...base,
    row: base.row * boost,
    num: base.num * boost,
    name: base.name * boost,
    tag: base.tag * boost,
  };
  const long = Array.from(model.name).length > LONG_TITLE;
  const titleSize = (long ? d.titleLong : d.title) * u;
  const numWidth = d.num * 2.2 * u;

  return (
    <View
      ref={ref}
      collapsable={false}
      style={[
        styles.card,
        {
          width,
          height: width * SHARE_CARD_ASPECT,
          backgroundColor: palette.bg,
          paddingHorizontal: 32 * u,
          paddingTop: 34 * u,
          paddingBottom: 26 * u,
        },
      ]}
    >
      <View style={{ gap: 6 * u }}>
        <CardText style={[styles.overline, { color: palette.t2, fontSize: 12.5 * u }]}>연결 세트</CardText>
        <CardText
          style={[
            styles.title,
            {
              color: palette.ink,
              fontSize: titleSize,
              lineHeight: titleSize * 1.2,
              letterSpacing: -0.02 * titleSize,
            },
          ]}
          lineBreakStrategyIOS="hangul-word"
          textBreakStrategy="highQuality"
        >
          {model.name}
        </CardText>
      </View>

      <View style={[styles.flow, { paddingVertical: 18 * u, gap: d.gap * u }]}>
        {model.items.map((item) => (
          <View key={item.index} style={[styles.row, { minHeight: d.row * u }]}>
            <CardText style={[styles.num, { color: palette.t2, fontSize: d.num * u, width: numWidth }]}>
              {item.index}
            </CardText>
            <CardText
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={[styles.name, { color: palette.ink, fontSize: d.name * u, letterSpacing: -0.01 * d.name * u }]}
            >
              {item.ko}
            </CardText>
            <CardText style={[styles.tag, { color: palette.t2, fontSize: d.tag * u, marginLeft: 12 * u }]}>
              {item.group}
            </CardText>
          </View>
        ))}
        {model.overflow > 0 && (
          <View style={[styles.row, { minHeight: d.row * u }]}>
            <View style={{ width: numWidth }} />
            <CardText style={[styles.more, { color: palette.t2, fontSize: d.name * u }]}>
              외 {model.overflow}개
            </CardText>
          </View>
        )}
      </View>

      <View
        style={[
          styles.footer,
          { borderTopColor: palette.line, borderTopWidth: Math.max(1, u), paddingTop: 16 * u },
        ]}
      >
        <CardText style={[styles.brand, { color: palette.ink, fontSize: 18 * u, letterSpacing: -0.5 * u }]}>
          {APP_NAME}
        </CardText>
        <CardText style={[styles.count, { color: palette.t2, fontSize: 14 * u }]}>
          {model.total}개 기술
        </CardText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    justifyContent: 'space-between',
  },
  overline: {
    fontWeight: '500',
  },
  title: {
    fontWeight: '700',
  },
  flow: {
    flex: 1,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  num: {
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
  },
  name: {
    flex: 1,
    fontWeight: '700',
  },
  tag: {
    fontWeight: '400',
  },
  more: {
    flex: 1,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontWeight: '900',
  },
  count: {
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
  },
});

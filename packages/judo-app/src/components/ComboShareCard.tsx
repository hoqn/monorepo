import React from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import { APP_NAME } from '@/lib/app-name';
import type { ShareCardDensity, ShareCardModel } from '@/lib/share-card';
import { DARK_COLORS, type ThemeColors } from '@/theme/colors';

/** 디자인 기준 폭. 모든 치수는 이 폭의 단위(u)로 적고 실제 폭에 맞춰 늘린다. */
const BASE_W = 360;
/** 4:5 세로 카드 */
export const SHARE_CARD_ASPECT = 5 / 4;
/** 내보내는 이미지 크기 (px) */
export const SHARE_CARD_EXPORT = { width: 1080, height: 1350 } as const;

interface DensitySpec {
  /** 줄 높이 = 번호 원 지름 */
  dot: number;
  num: number;
  name: number;
  tag: number;
  /** 줄 사이 연결선 길이 */
  gap: number;
  /** 세트 이름 글자 크기: 짧은 이름 / 긴 이름 */
  title: number;
  titleLong: number;
}

const DENSITY: Record<ShareCardDensity, DensitySpec> = {
  hero: { dot: 40, num: 14, name: 25, tag: 12, gap: 22, title: 40, titleLong: 30 },
  regular: { dot: 30, num: 11.5, name: 19.5, tag: 11, gap: 12, title: 34, titleLong: 27 },
  compact: { dot: 18, num: 8.5, name: 14, tag: 9.5, gap: 3.5, title: 27, titleLong: 22 },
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
  /** 시스템 테마와 무관하게 늘 같은 팔레트로 그린다. 기본은 검은 띠 잉크(DARK_COLORS). */
  palette?: ThemeColors;
  /** 캡처용 (react-native-view-shot captureRef) */
  ref?: React.Ref<React.ComponentRef<typeof View>>;
}

/**
 * 연결 세트 공유 카드. 글자만으로 그린다 (영상 프레임 · 썸네일 · 일러스트 없음).
 * 세트 이름(히어로) → 01 → 02 → 03 세로 흐름(연결선 + 메치기/굳히기 색) → 앱 이름 꼬리말.
 */
export function ComboShareCard({ model, width, palette = DARK_COLORS, ref }: ComboShareCardProps) {
  const u = width / BASE_W;
  const base = DENSITY[model.density];
  // 기술이 하나뿐이면 줄 하나가 카드의 주인공이 되도록 한 단계 더 키운다.
  const boost = model.items.length === 1 && model.overflow === 0 ? 1.3 : 1;
  const d = {
    ...base,
    dot: base.dot * boost,
    num: base.num * boost,
    name: base.name * boost,
    tag: base.tag * boost,
  };
  const long = Array.from(model.name).length > LONG_TITLE;
  const titleSize = (long ? d.titleLong : d.title) * u;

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
          paddingHorizontal: 30 * u,
          paddingTop: 30 * u,
          paddingBottom: 24 * u,
        },
      ]}
    >
      <View style={{ gap: 10 * u }}>
        <CardText
          style={[
            styles.overline,
            { color: palette.textSecondary, fontSize: 11.5 * u, letterSpacing: 0.4 * u },
          ]}
        >
          연결 세트
        </CardText>
        <CardText
          style={[
            styles.title,
            {
              color: palette.text,
              fontSize: titleSize,
              lineHeight: titleSize * 1.18,
              letterSpacing: -0.035 * titleSize,
            },
          ]}
          lineBreakStrategyIOS="hangul-word"
          textBreakStrategy="highQuality"
        >
          {model.name}
        </CardText>
      </View>

      <View style={[styles.flow, { paddingVertical: 18 * u }]}>
        {model.items.map((item, i) => {
          // 분류는 색 없이 글자로 (quiet v7): 번호 원은 채움 회색 위 먹색
          const tint = { fg: palette.text, bg: palette.surfaceSecondary };
          const last = i === model.items.length - 1 && model.overflow === 0;
          return (
            <View key={item.index}>
              <View style={[styles.row, { height: d.dot * u, gap: 14 * u }]}>
                <View
                  style={[
                    styles.dot,
                    {
                      width: d.dot * u,
                      height: d.dot * u,
                      borderRadius: (d.dot * u) / 2,
                      backgroundColor: tint.bg,
                    },
                  ]}
                >
                  <CardText style={[styles.num, { color: tint.fg, fontSize: d.num * u }]}>
                    {String(item.index).padStart(2, '0')}
                  </CardText>
                </View>
                <CardText
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={[
                    styles.name,
                    {
                      color: palette.text,
                      fontSize: d.name * u,
                      letterSpacing: -0.02 * d.name * u,
                    },
                  ]}
                >
                  {item.ko}
                </CardText>
                <CardText style={[styles.tag, { color: tint.fg, fontSize: d.tag * u }]}>
                  {item.group}
                </CardText>
              </View>
              {!last && (
                <View
                  style={{
                    width: 2 * u,
                    height: d.gap * u,
                    marginLeft: (d.dot * u) / 2 - u,
                    backgroundColor: palette.surfaceSecondary,
                  }}
                />
              )}
            </View>
          );
        })}
        {model.overflow > 0 && (
          <View style={[styles.row, { height: d.dot * u, gap: 14 * u }]}>
            <View style={{ width: d.dot * u }} />
            <CardText style={[styles.more, { color: palette.textSecondary, fontSize: d.name * u }]}>
              외 {model.overflow}개
            </CardText>
          </View>
        )}
      </View>

      <View
        style={[
          styles.footer,
          { borderTopColor: palette.border, borderTopWidth: Math.max(1, u), paddingTop: 14 * u },
        ]}
      >
        <CardText
          style={[styles.brand, { color: palette.text, fontSize: 15 * u, letterSpacing: -0.2 * u }]}
        >
          {APP_NAME}
        </CardText>
        <CardText style={[styles.count, { color: palette.textSecondary, fontSize: 12 * u }]}>
          기술 {model.total}개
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
    fontWeight: '700',
  },
  title: {
    fontWeight: '800',
  },
  flow: {
    flex: 1,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  num: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  name: {
    flex: 1,
    fontWeight: '700',
  },
  tag: {
    fontWeight: '700',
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
    fontWeight: '800',
  },
  count: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});

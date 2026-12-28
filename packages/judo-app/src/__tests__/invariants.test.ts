import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
  },
}));

import { STORAGE_KEY } from '@/lib/storage';
import {
  BOTTOM_BAR_SIDE,
  MINI_PLAYER_GAP,
  MINI_PLAYER_HEIGHT,
  TAB_BAR_HEIGHT,
  miniPlayerTabBottom,
  tabBarBottom,
  tabContentBottomPadding,
} from '@/lib/tab-bar-geometry';

const APP_ROOT = path.resolve(__dirname, '../..');
const SRC_ROOT = path.join(APP_ROOT, 'src');

function readText(relPath: string): string {
  return fs.readFileSync(path.join(APP_ROOT, relPath), 'utf8');
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listTsFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Identifier-Freeze & v1.0 launch readiness invariants', () => {
  it('preserves frozen identifiers and v1.0 iOS launch config in app.json and storage.ts', () => {
    const appJson = JSON.parse(readText('app.json')) as {
      expo: {
        slug: string;
        scheme: string;
        ios: {
          bundleIdentifier: string;
          supportsTablet: boolean;
          infoPlist?: {
            CFBundleLocalizations?: string[];
            ITSAppUsesNonExemptEncryption?: boolean;
          };
        };
      };
    };

    // Frozen identifiers
    expect(appJson.expo.slug).toBe('judo-app');
    expect(appJson.expo.scheme).toBe('judoapp');
    expect(appJson.expo.ios.bundleIdentifier).toBe('com.hoqn.judoapp');
    expect(STORAGE_KEY).toBe('judo-app:prefs:v1');

    // v1.0 launch readiness
    expect(appJson.expo.ios.supportsTablet).toBe(false);
    expect(appJson.expo.ios.infoPlist?.CFBundleLocalizations).toContain('ko');
    expect(appJson.expo.ios.infoPlist?.ITSAppUsesNonExemptEncryption).toBe(false);
  });

  it('validates ios/app/Info.plist frozen URL schemes and launch keys when /ios exists', () => {
    const plistPath = path.join(APP_ROOT, 'ios/app/Info.plist');
    if (!fs.existsSync(plistPath)) return;

    const plist = fs.readFileSync(plistPath, 'utf8');

    // CFBundleURLSchemes must retain both frozen schemes
    const urlSchemesBlock =
      /<key>CFBundleURLSchemes<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(plist)?.[1] ?? '';
    expect(urlSchemesBlock).toContain('<string>judoapp</string>');
    expect(urlSchemesBlock).toContain('<string>com.hoqn.judoapp</string>');

    // Portrait-only v1.0: no upside-down orientation
    expect(plist).not.toContain('UIInterfaceOrientationPortraitUpsideDown');

    // Minimum iOS version aligned with deployment target 16.4
    expect(plist).toMatch(/<key>LSMinimumSystemVersion<\/key>\s*<string>16\.4<\/string>/);

    // Korean localization & non-exempt encryption declaration
    const locBlock =
      /<key>CFBundleLocalizations<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(plist)?.[1] ?? '';
    expect(locBlock).toContain('<string>ko</string>');
    expect(plist).toMatch(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\s*\/>/);
  });
});

describe('YouTube RMF & player token hygiene invariants', () => {
  it('enforces youtube-nocookie, >= 200pt height, focus/AppState pause, and zero raw color/overlay literals', () => {
    const playerSrc = readText('src/components/YoutubeVideoPlayer.tsx');

    expect(playerSrc).toContain('https://www.youtube-nocookie.com');
    expect(playerSrc).toContain('Math.max(200,');
    expect(playerSrc).toContain('useIsFocused');
    expect(playerSrc).toContain('AppState');
    expect(playerSrc).not.toContain('OVERLAY_PILL');

    const rawHexOrRgba = playerSrc.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g) ?? [];
    expect(rawHexOrRgba, `Unexpected raw color literals in YoutubeVideoPlayer.tsx`).toEqual([]);
  });
});

describe('v5 2+1 NativeTabs invariants', () => {
  const nonTestSrcFiles = () =>
    listTsFiles(SRC_ROOT).filter((file) => !file.includes(`${path.sep}__tests__${path.sep}`));

  it('keeps index · log · search in NativeTabs with the system bar hidden behind a full-width bar', () => {
    const tabsSrc = readText('src/app/(tabs)/_layout.tsx');
    expect(tabsSrc).toContain("from 'expo-router/native-tabs'");
    const triggers = [...tabsSrc.matchAll(/<NativeTabs\.Trigger name="([^"]+)"/g)].map((m) => m[1]);
    expect(triggers).toEqual(['index', 'log', 'search']);
    for (const label of ['도감', '기록', '검색']) {
      expect(tabsSrc).toContain(`<NativeTabs.Trigger.Label>${label}</NativeTabs.Trigger.Label>`);
    }
    // v6.0b: iOS 26 시스템 막대는 세 탭을 묶어도 화면 폭의 약 70%라서 숨기고 GlassTabBar를 그린다.
    // role="search"를 쓰면 검색이 따로 떨어진 원으로 나뉘고, 시스템 줄이기 동작은 흉내 내지 않는다.
    expect(tabsSrc).toContain('<NativeTabs hidden>');
    expect(tabsSrc).toContain('<GlassTabBar />');
    expect(tabsSrc).not.toContain('role="search"');
    expect(tabsSrc).not.toContain('minimizeBehavior');
    expect(tabsSrc).not.toContain('BottomAccessory');

    const barSrc = readText('src/components/GlassTabBar.tsx');
    expect(barSrc).toContain("from 'expo-glass-effect'");
    expect(barSrc).toContain('<GlassView');
    expect(barSrc).toContain('LIQUID_GLASS && !reduceTransparency');
    expect(barSrc).toContain('accessibilityRole="tabbar"');
    expect(barSrc).toContain('accessibilityRole="tab"');
    expect(barSrc).toContain('accessibilityState={{ selected: isSelected }}');
    expect(barSrc).toContain('emitTabReselect');
    // 언마운트하지 않는다 (Fabric 재활용으로 tabbar 특성이 다른 뷰에 남는다): 키보드 밑으로 내려 둔다
    expect(barSrc).not.toContain('return null');
    expect(barSrc).toContain('keyboardVisible ? styles.underKeyboard : null');
    expect(barSrc).toContain('left: BOTTOM_BAR_SIDE');
    expect(barSrc).toContain('right: BOTTOM_BAR_SIDE');

    const glassSrc = readText('src/lib/liquid-glass.ts');
    expect(glassSrc).toContain('isLiquidGlassAvailable() && isGlassEffectAPIAvailable()');
    expect(glassSrc).toContain('DynamicColorIOS');
  });

  it('sizes the bottom bar, mini-player and tab content padding from one geometry', () => {
    expect(TAB_BAR_HEIGHT).toBe(62);
    expect(MINI_PLAYER_HEIGHT).toBe(58);
    expect(MINI_PLAYER_GAP).toBe(8);
    expect(BOTTOM_BAR_SIDE).toBeGreaterThanOrEqual(12);
    expect(BOTTOM_BAR_SIDE).toBeLessThanOrEqual(16);
    // iPhone 16 (insets.bottom 34): bar 22pt above the screen edge, like the system bar; SE (0): 12pt.
    expect(tabBarBottom(34)).toBe(22);
    expect(tabBarBottom(0)).toBe(12);
    expect(miniPlayerTabBottom(34)).toBe(22 + 62 + 8);
    expect(miniPlayerTabBottom(0)).toBe(12 + 62 + 8);
    // last row clears the bar (and the mini-player) by 16pt, no larger dead gap
    expect(tabContentBottomPadding(34, false)).toBe(100);
    expect(tabContentBottomPadding(34, true)).toBe(166);
    expect(tabContentBottomPadding(0, false)).toBe(90);
    expect(tabContentBottomPadding(0, true)).toBe(156);
  });

  it('has no removed routes and no stale root Home', () => {
    expect(fs.existsSync(path.join(SRC_ROOT, 'app/index.tsx'))).toBe(false);
    for (const removed of [
      'app/clip-modal.tsx',
      'app/category',
      'app/flow',
      'app/tracks',
      'app/app-info.tsx',
      'lib/youtube-url.ts',
      'lib/flow-graph.ts',
      'lib/kuzushi-direction.ts',
      'data/tracks.ts',
      'app/practice',
      'lib/practice-timer.ts',
      'app/(tabs)/compare.tsx',
      'app/(tabs)/basics.tsx',
      'app/(tabs)/glossary.tsx',
    ]) {
      expect(fs.existsSync(path.join(SRC_ROOT, removed)), `${removed} must be removed`).toBe(false);
    }
    for (const route of ['basics', 'confusables', 'glossary', 'settings', 'technique-info', 'log-day']) {
      expect(fs.existsSync(path.join(SRC_ROOT, `app/${route}.tsx`)), `missing ${route}.tsx`).toBe(true);
    }
  });

  it('clears the bottom bar on all three tab screens and keeps search in its own tab', () => {
    for (const [rel, tab] of [
      ['src/app/(tabs)/index.tsx', 'index'],
      ['src/app/(tabs)/log.tsx', 'log'],
      ['src/app/(tabs)/search/index.tsx', 'search'],
    ] as const) {
      const src = readText(rel);
      expect(src, `${rel} bottom padding`).toContain('useTabContentBottomPadding()');
      expect(src, `${rel} hard-coded padding`).not.toMatch(/hasNowPlaying \? \d+ : \d+/);
      expect(src, `${rel} scroll to top`).toContain(`useScrollToTopOnReselect('${tab}'`);
    }
    // 검색 칸은 이제 헤더에 있다. 불투명 headerStyle 배경은 iOS 26에서 큰 제목 「검색」을 가린다.
    const searchLayoutSrc = readText('src/app/(tabs)/search/_layout.tsx');
    expect(searchLayoutSrc).not.toContain('headerStyle');
    const homeSrc = readText('src/app/(tabs)/index.tsx');
    expect(homeSrc).not.toContain('headerSearchBarOptions');
    const searchSrc = readText('src/app/(tabs)/search/index.tsx');
    expect(searchSrc).toContain('headerSearchBarOptions');
    // v6.0: 큰 제목 + 검색 막대에서 키보드 인셋 자동 조정을 겹치면 첫 줄이 상태 막대 밑으로 밀린다.
    expect(searchSrc).not.toContain('automaticallyAdjustKeyboardInsets');
    expect(searchSrc).toContain('contentInsetAdjustmentBehavior="automatic"');
  });

  it('keeps the tag sheet typing-free apart from the optional filter', () => {
    const sheetSrc = readText('src/app/log-day.tsx');
    expect(sheetSrc.match(/<TextInput\b/g) ?? []).toHaveLength(1);
    expect(sheetSrc).not.toMatch(/\bmemo\b|\bstreak\b|Notifications/i);
  });

  it('registers every root stack screen and keeps grabber sheets headerless', () => {
    const layoutSrc = readText('src/app/_layout.tsx');
    for (const name of [
      '(tabs)',
      'technique/[id]',
      'basics',
      'confusables',
      'compare/index',
      'glossary',
      'term/[id]',
      'pick-technique',
      'add-to-playlist',
      'technique-info',
      'settings',
      'playlist/[id]',
      'import-set',
      'player/[id]',
      'log-day',
    ]) {
      expect(layoutSrc, `Missing Stack.Screen name="${name}"`).toContain(`name="${name}"`);
    }
    expect(layoutSrc).not.toContain('name="index"');
    expect(layoutSrc).not.toContain('NativeTabs');
    expect(layoutSrc).not.toContain('practice/');

    // iOS 26: formSheet + detents + headerShown: true leaves a blank body
    const screens = layoutSrc.split('<Stack.Screen').slice(1);
    for (const block of screens) {
      if (block.includes("presentation: 'formSheet'")) {
        expect(block, block.slice(0, 60)).toContain('headerShown: false');
        expect(block).not.toContain('headerShown: true');
      }
    }
    const logDay = screens.find((b) => b.includes('name="log-day"')) ?? '';
    // formSheet + headerShown: false 에서는 iOS 26 Fabric에서 목록이 커스텀 헤더를 덮는다
    expect(logDay).toContain("presentation: 'modal'");
    expect(logDay).toContain('headerShown: true');
    expect(logDay).not.toContain('sheetAllowedDetents');
    const logDaySrc = readText('src/app/log-day.tsx');
    expect(logDaySrc).toContain('headerLeft');
    expect(logDaySrc).toContain('headerRight');
    expect(logDaySrc).toContain('contentInsetAdjustmentBehavior="automatic"');

    const miniSrc = readText('src/components/MiniPlayerBar.tsx');
    // 세 탭에서는 탭 막대 바로 위, 같은 여백 · 같은 알약 모서리
    expect(miniSrc).toContain('miniPlayerTabBottom(insets.bottom)');
    expect(miniSrc).toContain('left: BOTTOM_BAR_SIDE');
    expect(miniSrc).toContain('borderRadius: MINI_PLAYER_HEIGHT / 2');
    // 유리는 opacity < 1이면 깨진다: 유리 자체는 glassEffectStyle 전환, 내용만 페이드
    expect(miniSrc).toContain("style: glassOn ? 'regular' : 'none'");
    expect(miniSrc).toContain('<Animated.View style={[styles.glassContent, { opacity: fade }]}>');
    const glassBlock = miniSrc.slice(miniSrc.indexOf('if (glass) {'), miniSrc.indexOf('<GlassView'));
    expect(glassBlock).not.toContain('opacity');
  });

  it('leaves zero stale references to removed routes, personal APIs or @react-navigation', () => {
    const offenders: string[] = [];
    const banned = [
      '/app-info',
      '/clip-modal',
      '/category/',
      "'/tracks",
      "'/flow",
      '`/flow',
      'personalById',
      'youtube-url',
      '@react-navigation/',
      'react-native-reanimated',
      'paddingBottom: 110',
      'practice-timer',
      '/practice/',
      "'/(tabs)/basics",
      "'/(tabs)/compare",
      "'/(tabs)/glossary",
    ];
    for (const file of nonTestSrcFiles()) {
      const content = fs.readFileSync(file, 'utf8');
      for (const needle of banned) {
        if (content.includes(needle)) offenders.push(`${path.relative(APP_ROOT, file)}: ${needle}`);
      }
    }
    expect(offenders, 'Stale references found').toEqual([]);
  });

  it('contains zero visible em or en dashes in UI source', () => {
    const offenders: string[] = [];
    for (const file of [
      ...listTsFiles(path.join(SRC_ROOT, 'app')),
      ...listTsFiles(path.join(SRC_ROOT, 'components')),
    ]) {
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('{/*')) return;
        if (/[\u2013\u2014]/.test(line)) offenders.push(`${path.relative(APP_ROOT, file)}:${idx + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the player free of pin/startAt overrides and exposes onTimeChange', () => {
    const playerSrc = readText('src/components/YoutubeVideoPlayer.tsx');
    expect(playerSrc).not.toMatch(/\bpinned\b|onTogglePin|startAtOverride/);
    expect(playerSrc).toContain('onTimeChange');
  });
});

describe('Color hygiene (BRAND_DIRECTION.md §3.2)', () => {
  it('contains zero raw #fff/#ffffff or unauthorized hex/rgba literals in src/app and src/components', () => {
    const uiFiles = [
      ...listTsFiles(path.join(SRC_ROOT, 'app')),
      ...listTsFiles(path.join(SRC_ROOT, 'components')),
    ];

    const whiteViolations: string[] = [];
    const unauthorizedColorViolations: string[] = [];

    for (const file of uiFiles) {
      const rel = path.relative(APP_ROOT, file);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        if (/#(?:fff|ffffff)\b/i.test(line)) {
          whiteViolations.push(`${rel}:${idx + 1}: ${line.trim()}`);
        }
        const matches = line.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g);
        if (!matches) return;
        // Documented iOS shadowColor: '#000' in SegmentedControl.tsx (BRAND_DIRECTION.md §3.2)
        const isAllowedShadow =
          rel === 'src/components/SegmentedControl.tsx' && /^\s*shadowColor:\s*'#000',?\s*$/.test(line);
        if (!isAllowedShadow) {
          unauthorizedColorViolations.push(`${rel}:${idx + 1}: ${line.trim()}`);
        }
      });
    }

    expect(whiteViolations, 'Raw #fff/#ffffff literals found').toEqual([]);
    expect(unauthorizedColorViolations, 'Unauthorized raw hex/rgba literals found').toEqual([]);
  });
});

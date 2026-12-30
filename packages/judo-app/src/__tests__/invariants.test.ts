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
  SEARCH_BUTTON_GAP,
  SEARCH_BUTTON_SIZE,
  TAB_BAR_HEIGHT,
  miniPlayerTabBottom,
  tabBarBottom,
  tabCapsuleWidth,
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
    // v6.2: 검색은 GlassTabBar 안에서 직접 떼어 낸 원으로 그린다 (시스템 role="search"는 쓰지 않는다).
    // 시스템 줄이기 동작은 흉내 내지 않는다.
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
    // v6.2: 도감 · 기록 알약 + 떼어 낸 검색 원, 각자의 GlassView (합치지 않는다)
    expect(barSrc.match(/<GlassView\b/g)?.length).toBe(2);
    expect(barSrc).not.toContain('GlassContainer');
    expect(barSrc).toContain('gap: SEARCH_BUTTON_GAP');
    expect(barSrc).toContain('width: SEARCH_BUTTON_SIZE');
    expect(barSrc).toContain('height: SEARCH_BUTTON_SIZE');
    expect(barSrc).toContain('borderRadius: SEARCH_BUTTON_SIZE / 2');
    // 두 조각 사이 빈틈이 터치를 삼키지 않는다
    expect(barSrc).toContain("pointerEvents={keyboardVisible ? 'none' : 'box-none'}");
    // tabbar는 두 조각을 감싸는 한 뷰에만: VoiceOver는 막대 하나에 탭 셋(도감 · 기록 · 검색)
    expect(barSrc.match(/accessibilityRole="tabbar"/g)?.length).toBe(1);
    expect(barSrc.match(/accessibilityRole="tab"/g)?.length).toBe(2);
    expect(barSrc).toContain('accessibilityState={{ selected: searchSelected }}');
    // GlassView에 overflow: 'hidden'을 두면 가장자리 · 그림자가 죽는다
    expect(barSrc).not.toMatch(/overflow:\s*'hidden'/);

    const glassSrc = readText('src/lib/liquid-glass.ts');
    expect(glassSrc).toContain('isLiquidGlassAvailable() && isGlassEffectAPIAvailable()');
    expect(glassSrc).toContain('DynamicColorIOS');
  });

  it('lets reselect-to-top reach a negative large-title rest offset', () => {
    // iOS scrollTo는 contentInset으로 y를 자른다 (자동 헤더 여백 제외): 없으면 검색 탭 쉬는 위치(-225)가 0으로 잘려
    // 최근 본 첫 줄이 헤더 밑에 숨는다.
    const hookSrc = readText('src/lib/tab-bar.ts');
    expect(hookSrc).toContain('scrollToOverflowEnabled: true');
    const searchSrc = readText('src/app/(tabs)/search/index.tsx');
    expect(searchSrc.match(/useScrollToTopOnReselect\('search', scrollRef\)/g)?.length).toBe(2);
    expect(searchSrc.match(/\{\.\.\.scrollToTop\}/g)?.length).toBe(2);
    expect(searchSrc).toContain('contentInsetAdjustmentBehavior="automatic"');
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
    // v6.2 떼어 낸 검색 원: 막대 높이와 같은 정원, 알약과 8pt
    expect(SEARCH_BUTTON_SIZE).toBe(TAB_BAR_HEIGHT);
    expect(SEARCH_BUTTON_GAP).toBe(8);
    // 알약 + 간격 + 원 = 미니 플레이어 폭 (양 끝이 맞는다)
    expect(tabCapsuleWidth(393)).toBe(299);
    expect(tabCapsuleWidth(375)).toBe(281);
    for (const w of [375, 393, 402, 440]) {
      expect(tabCapsuleWidth(w) + SEARCH_BUTTON_GAP + SEARCH_BUTTON_SIZE).toBe(w - BOTTOM_BAR_SIDE * 2);
    }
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
    for (const route of ['basics', 'confusables', 'glossary', 'settings', 'technique-info', 'log-day', 'technique-note']) {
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

  it('keeps the tag sheet tap-first: optional filter plus one collapsed day note, no streaks or reminders', () => {
    const sheetSrc = readText('src/app/log-day.tsx');
    // 거르기 칸 + 접혀 있는 한 줄 메모 (열기 전에는 입력칸이 없다)
    expect((sheetSrc.match(/<TextInput\b/g) ?? []).length).toBeLessThanOrEqual(2);
    expect(sheetSrc).toContain('noteOpen ?');
    expect(sheetSrc).toContain('useState(() => Boolean(existing?.note))');
    expect(sheetSrc).toContain('maxLength={MAX_DAY_NOTE_LENGTH}');
    expect(sheetSrc).not.toMatch(/\bmemo\b|\bstreak\b|Notifications/i);
    // 기술별 메모 모달도 연속 기록 · 알림이 없다
    expect(readText('src/app/technique-note.tsx')).not.toMatch(/\bstreak\b|Notifications|fetch\(/i);
  });

  it('keeps 오늘 배움 from wiping the day note', () => {
    const ctx = readText('src/context/PreferencesContext.tsx');
    expect(ctx).toContain('updated.note');
    expect(readText('src/lib/training-logs.ts')).toContain('existing.note');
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
      'technique-note',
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
    const noteBlock = screens.find((b) => b.includes('name="technique-note"')) ?? '';
    expect(noteBlock).toContain("presentation: 'modal'");
    expect(noteBlock).toContain('headerShown: true');
    expect(noteBlock).toContain('headerTransparent: false');
    const noteSrc = readText('src/app/technique-note.tsx');
    expect(noteSrc).toContain('headerLeft');
    expect(noteSrc).toContain('headerRight');
    expect(noteSrc).toContain('contentInsetAdjustmentBehavior="automatic"');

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

describe('Quiet language v7 (design system revision)', () => {
  // v7 화면(홈 · 기술 상세 · 기록)과 그 부품은 여섯 단계 글자만 쓴다: 크기는 TYPE에서만 가져온다.
  const V7_FILES = [
    'src/app/(tabs)/index.tsx',
    'src/app/(tabs)/log.tsx',
    'src/app/technique/[id].tsx',
    'src/app/technique-note.tsx',
    'src/components/YoutubeVideoPlayer.tsx',
    'src/components/TechniqueRow.tsx',
    'src/components/MiniPlayerRow.tsx',
    'src/components/PracticeButton.tsx',
    'src/components/SegmentedControl.tsx',
    'src/components/SourceLinkRow.tsx',
  ];

  it('uses only the six type sizes in the v7 screens (no raw fontSize literals)', () => {
    const offenders: string[] = [];
    for (const rel of V7_FILES) {
      readText(rel)
        .split('\n')
        .forEach((line, idx) => {
          if (/fontSize:\s*\d/.test(line)) offenders.push(`${rel}:${idx + 1}: ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
    const typeSrc = readText('src/theme/type.ts');
    expect(typeSrc.match(/fontSize: \d+/g)?.map((m) => Number(m.split(' ')[1]))).toEqual([33, 30, 20, 17, 14, 12]);
  });

  it('keeps blue for practice only and red for safety only in the v7 screens', () => {
    for (const rel of V7_FILES) {
      const src = readText(rel);
      expect(src, rel).not.toMatch(/groupTint|categoryTint|throwTint|grappleTint|colors\.amber|colors\.green/);
    }
    // 청색은 수련 버튼 · 달력 · 잔디 · 배운 횟수에만
    const blueUsers = V7_FILES.filter((rel) => /colors\.blue\b|colors\.blueText|colors\.blueMark/.test(readText(rel)));
    expect(blueUsers.sort()).toEqual(
      [
        'src/app/(tabs)/log.tsx',
        'src/app/technique/[id].tsx',
        'src/components/PracticeButton.tsx',
        'src/components/TechniqueRow.tsx',
      ].sort(),
    );
  });

  it('draws 오늘 배움 / 오늘 기록 with an empty ring before and a blue check after', () => {
    const btn = readText('src/components/PracticeButton.tsx');
    expect(btn).toContain('name="ellipse-outline"');
    expect(btn).toContain('name="checkmark"');
    expect(btn).not.toContain('name="add"');
    expect(btn).toContain('backgroundColor: colors.blue');
    expect(readText('src/app/technique/[id].tsx')).toContain('<PracticeButton');
    expect(readText('src/app/(tabs)/log.tsx')).toContain('<PracticeButton');
  });

  it('draws the 12-week heatmap as full-width squares, not dots', () => {
    const log = readText('src/app/(tabs)/log.tsx');
    expect(log).toMatch(/const HEAT_GAP = [34];/);
    expect(log).toMatch(/heatmapColumn: \{[^}]*flex: 1,[^}]*gap: HEAT_GAP/);
    expect(log).toMatch(/heatmapCell: \{[^}]*aspectRatio: 1,[^}]*borderRadius: RADIUS\.mark/);
    const colors = readText('src/theme/colors.ts');
    expect(colors).toMatch(/mark: 3,/);
  });

  it('renders the 7-column calendar as explicit flex week rows (no 100/7% flexWrap overflow)', () => {
    const log = readText('src/app/(tabs)/log.tsx');
    expect(log).not.toContain('100 / 7');
    expect(log).toMatch(/weekGridRow: \{[^}]*flexDirection: 'row'/);
    expect(log).toMatch(/weekday: \{[^}]*flex: 1/);
    expect(log).toMatch(/cell: \{[^}]*flex: 1/);
  });

  it('keeps inline source links quiet: t2 text only, no box, no colour, no haptics, never inside another Pressable', () => {
    const row = readText('src/components/SourceLinkRow.tsx');
    expect(row).not.toMatch(/colors\.(blue\w*|red)\b/);
    expect(row).not.toMatch(/Haptics|borderWidth|backgroundColor|textDecoration|RADIUS\./);
    expect(row).toContain('...TYPE.cap');
    expect(row).toContain('hitSlop={10}');
    expect(row).not.toMatch(/[\u2013\u2014]/);
    for (const rel of ['src/app/technique/[id].tsx', 'src/app/technique-info.tsx', 'src/app/compare/index.tsx']) {
      expect(readText(rel), rel).toContain('<SourceLinkRow');
    }
    // 연결 카드: 기술로 가는 Pressable이 닫힌 뒤에 출처 줄이 형제로 온다
    const detail = readText('src/app/technique/[id].tsx');
    expect(detail).toMatch(/<\/Pressable>\s*\{sourceRow\}/);
    // 출처 목록을 여는 일은 진동 없이 화면 이동만
    const openSources = detail.slice(detail.indexOf('const openSources'), detail.indexOf('const openSources') + 260);
    expect(openSources).not.toContain('Haptics');
  });

  it('hides 오늘 배움 on prohibited techniques unless today already holds it (so it can be undone)', () => {
    const src = readText('src/app/technique/[id].tsx');
    expect(src).toContain('const showTodayButton = !technique.isForbidden || loggedToday;');
  });
});

describe('Quiet language v7 part 2 (every screen and component)', () => {
  const UI_FILES = () =>
    [...listTsFiles(path.join(SRC_ROOT, 'app')), ...listTsFiles(path.join(SRC_ROOT, 'components'))].map((f) =>
      path.relative(APP_ROOT, f),
    );

  it('uses no legacy colour aliases or legacy radii anywhere in src/app and src/components', () => {
    const legacy =
      /\bcolors\.(surface|surfaceSecondary|text|textSecondary|textTertiary|border|accent|onAccent|danger|dangerSoft)\b|\bRADIUS\.(sm|md|lg|xl)\b/;
    const offenders: string[] = [];
    for (const rel of UI_FILES()) {
      readText(rel)
        .split('\n')
        .forEach((line, idx) => {
          if (legacy.test(line)) offenders.push(`${rel}:${idx + 1}: ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
    // 별칭 자체도 팔레트에서 지웠다
    const colorsSrc = readText('src/theme/colors.ts');
    expect(colorsSrc).not.toMatch(/^\s+(surface|surfaceSecondary|text|textSecondary|textTertiary|border|accent|onAccent|danger|dangerSoft):/m);
    const radiusBlock = colorsSrc.slice(colorsSrc.indexOf('export const RADIUS'));
    expect(radiusBlock).not.toMatch(/^\s+(sm|md|lg|xl): \d+,/m);
    const radiusKeys = [...radiusBlock.slice(0, radiusBlock.indexOf('} as const')).matchAll(/^\s+(\w+): \d+,/gm)].map((m) => m[1]);
    expect(radiusKeys).toEqual(['mark', 'photo', 'sheet', 'pill']);
  });

  it('keeps every spring number in src/lib/motion.ts (no stiffness/damping elsewhere)', () => {
    const offenders: string[] = [];
    for (const file of nonTestSrc()) {
      const rel = path.relative(APP_ROOT, file);
      if (rel === 'src/lib/motion.ts') continue;
      fs.readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, idx) => {
          if (/\b(stiffness|damping)\s*:/.test(line)) offenders.push(`${rel}:${idx + 1}: ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
  });

  it('uses red only in safety UI (never for delete or remove)', () => {
    const SAFETY = ['src/app/technique/[id].tsx', 'src/app/technique-info.tsx', 'src/components/TechniqueRow.tsx'];
    const redUsers = UI_FILES().filter((rel) => /\b(colors|palette)\.red\b/.test(readText(rel)));
    expect(redUsers.filter((rel) => !SAFETY.includes(rel))).toEqual([]);
    // 삭제 · 빼기 줄은 먹색 또는 t2
    for (const rel of [
      'src/app/playlist/[id].tsx',
      'src/app/settings.tsx',
      'src/app/log-day.tsx',
      'src/app/technique-note.tsx',
      'src/components/DraggableComboList.tsx',
    ]) {
      expect(readText(rel), rel).not.toMatch(/colors\.red\b/);
    }
  });

  it('uses only the six type sizes (no raw fontSize literals outside the documented scaled exceptions)', () => {
    // 공유 카드는 폭에 비례해 그리고(1080 × 1350 내보내기), 썸네일 한자는 높이에 비례하며, 탭 막대 이름은 10.5pt다.
    const EXCEPTIONS = new Set([
      'src/components/ComboShareCard.tsx',
      'src/components/TechniqueThumb.tsx',
      'src/components/GlassTabBar.tsx',
    ]);
    const offenders: string[] = [];
    for (const rel of UI_FILES()) {
      if (EXCEPTIONS.has(rel)) continue;
      readText(rel)
        .split('\n')
        .forEach((line, idx) => {
          if (/fontSize:\s*\d/.test(line)) offenders.push(`${rel}:${idx + 1}: ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
    expect(readText('src/components/GlassTabBar.tsx').match(/fontSize:\s*[\d.]+/g)).toEqual(['fontSize: 10.5']);
  });

  it('follows the three haptic meanings: warning before destructive alerts, no lift or post-delete buzz', () => {
    for (const rel of ['src/app/playlist/[id].tsx', 'src/app/settings.tsx', 'src/app/log-day.tsx', 'src/app/technique-note.tsx']) {
      const src = readText(rel);
      // 경고 진동이 확인창보다 먼저
      const warn = src.indexOf('NotificationFeedbackType.Warning');
      const alert = src.indexOf('Alert.alert(');
      expect(warn, rel).toBeGreaterThan(-1);
      expect(warn, rel).toBeLessThan(alert);
    }
    expect(readText('src/app/settings.tsx')).not.toContain('NotificationFeedbackType.Success');
    // settings: 지우기마다 경고 진동이 확인창보다 먼저 (기술 메모 포함)
    const settingsSrc = readText('src/app/settings.tsx');
    expect(settingsSrc.match(/NotificationFeedbackType\.Warning/g)?.length).toBe(
      settingsSrc.match(/Alert\.alert\(/g)?.length,
    );
    expect(settingsSrc).toContain('clearTechniqueNotes()');
    // 메모를 지운 뒤에는 진동이 없다: Success는 저장에만
    const noteSrc = readText('src/app/technique-note.tsx');
    const deleteBlock = noteSrc.slice(noteSrc.indexOf('deleteTechniqueNote(technique.id)'), noteSrc.indexOf('deleteTechniqueNote(technique.id)') + 80);
    expect(deleteBlock).not.toContain('Haptics');
    expect(readText('src/app/playlist/[id].tsx')).not.toContain('NotificationFeedbackType.Success');
    for (const rel of UI_FILES()) {
      expect(readText(rel), rel).not.toContain('impactAsync');
    }
    // 지우기 · 화면 이동에는 진동이 없다
    expect(readText('src/app/glossary.tsx')).not.toMatch(/setTermQuery\(''\);\s*\n?\s*\}\s*\)/);
  });

  it('bolds search matches only (no underline or tint) and keeps the shared share card ink-on-white', () => {
    const hl = readText('src/components/HighlightText.tsx');
    expect(hl).toContain("fontWeight: '700'");
    expect(hl).not.toMatch(/textDecoration|backgroundColor/);
    expect(readText('src/app/(tabs)/search/index.tsx')).toContain('highlightQuery={query}');
    const card = readText('src/components/ComboShareCard.tsx');
    expect(card).toContain('palette = LIGHT_COLORS');
    expect(card).toContain('allowFontScaling={false}');
    expect(readText('src/app/share-set.tsx')).not.toContain('DARK_COLORS');
    expect(fs.existsSync(path.join(SRC_ROOT, 'components/GroupedList.tsx'))).toBe(false);
  });
});

function nonTestSrc(): string[] {
  return listTsFiles(SRC_ROOT).filter((file) => !file.includes(`${path.sep}__tests__${path.sep}`));
}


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

describe('v3 tab-less single-stack invariants', () => {
  const nonTestSrcFiles = () =>
    listTsFiles(SRC_ROOT).filter((file) => !file.includes(`${path.sep}__tests__${path.sep}`));

  it('has no (tabs) group and no removed routes', () => {
    expect(fs.existsSync(path.join(SRC_ROOT, 'app/(tabs)'))).toBe(false);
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
    ]) {
      expect(fs.existsSync(path.join(SRC_ROOT, removed)), `${removed} must be removed`).toBe(false);
    }
  });

  it('serves Home at src/app/index.tsx with a native header search bar', () => {
    const homeSrc = readText('src/app/index.tsx');
    expect(homeSrc).toContain('headerSearchBarOptions');
    expect(homeSrc).not.toMatch(/paddingBottom:\s*110\b/);
    for (const route of ['basics', 'confusables', 'glossary', 'settings', 'technique-info']) {
      expect(fs.existsSync(path.join(SRC_ROOT, `app/${route}.tsx`)), `missing ${route}.tsx`).toBe(true);
    }
  });

  it('registers every root stack screen and keeps grabber sheets headerless', () => {
    const layoutSrc = readText('src/app/_layout.tsx');
    for (const name of [
      'index',
      'technique/[id]',
      'basics',
      'confusables',
      'compare/index',
      'glossary',
      'term/[id]',
      'pick-technique',
      'technique-info',
      'settings',
      'playlist/[id]',
      'import-set',
      'player/[id]',
    ]) {
      expect(layoutSrc, `Missing Stack.Screen name="${name}"`).toContain(`name="${name}"`);
    }
    expect(layoutSrc).not.toContain('NativeTabs');
    expect(layoutSrc).not.toContain('practice/');
  });

  it('leaves zero stale references to removed routes, personal APIs or @react-navigation', () => {
    const offenders: string[] = [];
    const banned = [
      '/app-info',
      '/(tabs)',
      '/clip-modal',
      '/category/',
      "'/tracks",
      "'/flow",
      '`/flow',
      'personalById',
      'youtube-url',
      '@react-navigation/',
      'paddingBottom: 110',
      'practice-timer',
      '/practice/',
    ];
    for (const file of nonTestSrcFiles()) {
      const content = fs.readFileSync(file, 'utf8');
      for (const needle of banned) {
        if (content.includes(needle)) offenders.push(`${path.relative(APP_ROOT, file)}: ${needle}`);
      }
    }
    expect(offenders, 'Stale references found').toEqual([]);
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

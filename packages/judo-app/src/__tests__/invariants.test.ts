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

describe('UX v2.0 structural invariants', () => {
  it('replaces /app-info with /settings and leaves zero stale /app-info references', () => {
    expect(fs.existsSync(path.join(SRC_ROOT, 'app/app-info.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(SRC_ROOT, 'app/settings.tsx'))).toBe(true);

    const srcFiles = listTsFiles(SRC_ROOT).filter(
      (file) => !file.includes(`${path.sep}__tests__${path.sep}`),
    );
    const offenders: string[] = [];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('/app-info')) {
        offenders.push(path.relative(APP_ROOT, file));
      }
    }
    expect(offenders, 'Stale /app-info references found').toEqual([]);
  });

  it('registers all 5 NativeTabs triggers with minimizeBehavior="onScrollDown"', () => {
    const layoutSrc = readText('src/app/(tabs)/_layout.tsx');
    expect(layoutSrc).toContain('minimizeBehavior="onScrollDown"');
    for (const trigger of ['index', 'compare', 'basics', 'glossary', 'search']) {
      expect(layoutSrc, `Missing NativeTabs.Trigger name="${trigger}"`).toContain(
        `name="${trigger}"`,
      );
    }
  });

  it('keeps paddingBottom: 110 on all 5 floating-tab screens', () => {
    const tabScreens = [
      'src/app/(tabs)/index.tsx',
      'src/app/(tabs)/compare.tsx',
      'src/app/(tabs)/basics.tsx',
      'src/app/(tabs)/glossary.tsx',
      'src/app/(tabs)/search/index.tsx',
    ];
    for (const screen of tabScreens) {
      const src = readText(screen);
      expect(src, `${screen} must preserve paddingBottom: 110`).toMatch(/paddingBottom:\s*110\b/);
    }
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

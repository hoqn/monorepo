import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { INDEXABLE, SITE_URL } from './site.config.mjs';

// judo-app 데이터가 쓰는 `@/` 별칭. 내용은 복사하지 않고 그 자리에서 읽는다.
const appSrc = fileURLToPath(new URL('../judo-app/src', import.meta.url));
const appRoot = fileURLToPath(new URL('../judo-app', import.meta.url));

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  // 사이트맵은 준비만: 출시 전(INDEXABLE 꺼짐)에는 만들지 않는다
  integrations: INDEXABLE ? [sitemap()] : [],
  devToolbar: { enabled: false },
  vite: {
    resolve: { alias: { '@': appSrc } },
    server: { fs: { allow: ['.', appRoot] } },
  },
});

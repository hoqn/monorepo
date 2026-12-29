import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('../judo-app/src', import.meta.url)) } },
  test: { include: ['tests/**/*.test.ts'] },
});

import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vitest/config'

// Provide dev-database credentials for integration tests (vitest does not
// load .env automatically). These are non-secret local values.
process.env.DATABASE_URL ??= 'postgresql://goalpilot:goalpilot@localhost:54322/goalpilot?schema=public';
process.env.JWT_SECRET ??= 'goalpilot-dev-secret-do-not-use-in-production';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    include: ['src/lib/**/*.test.ts'],
  },
})

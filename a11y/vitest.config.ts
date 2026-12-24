import { defineConfig } from 'vitest/config';

/**
 * The accessibility checks, in a real Chrome over the kit's own preview (`pnpm test:a11y`). Apart from `pnpm test`,
 * because they need Chrome installed and jsdom lays out and paints nothing: no colours, no focus ring, no `inert`.
 */
export default defineConfig({
    test: {
        environment: 'node',
        include: ['a11y/**/*.spec.ts'],
        globalSetup: ['./a11y/serve-preview.ts'],
        testTimeout: 30_000,
        hookTimeout: 60_000,
        maxWorkers: 2,
    },
});

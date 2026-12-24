import { resolve } from 'node:path';

import { createServer } from 'vite';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
    export interface ProvidedContext {
        previewUrl: string;
    }
}

/** Serves the preview on a free port for the time of the run, so a gallery already open on 5190 is not disturbed. */
export async function setup(project: TestProject): Promise<() => Promise<void>> {
    const server = await createServer({
        configFile: resolve(import.meta.dirname, '../preview/vite.config.ts'),
        root: resolve(import.meta.dirname, '../preview'),
        server: { port: 0, strictPort: false, hmr: false },
        logLevel: 'error',
    });
    await server.listen();
    project.provide('previewUrl', server.resolvedUrls?.local[0] ?? '');

    return () => server.close();
}

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');

/** Every component an app can import: a capital letter followed by a small one, unlike a constant. */
function exportedComponents(): string[] {
    const files = readdirSync(resolve(ROOT, 'src'), { recursive: true, encoding: 'utf8' }).filter(
        (file) => file.endsWith('.tsx') && !file.includes('.spec'),
    );
    const barrels = readdirSync(resolve(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('index.ts'))
        .map((file) => readFileSync(resolve(ROOT, 'src', file), 'utf8'))
        .join('\n');

    return files.flatMap((file) => {
        const isPublic = barrels.includes(`export * from './${file.split('/').at(-1)?.replace('.tsx', '.js') ?? ''}'`);
        const source = readFileSync(resolve(ROOT, 'src', file), 'utf8');

        return isPublic
            ? Array.from(source.matchAll(/^export (?:function|const) ([A-Z][a-z]\w*)/gmu), (match) => match[1] ?? '')
            : [];
    });
}

describe('the preview', () => {
    it('draws every component of the kit, so that the checks here see it', () => {
        const preview = readdirSync(resolve(ROOT, 'preview'))
            .filter((file) => file.endsWith('.tsx'))
            .map((file) => readFileSync(resolve(ROOT, 'preview', file), 'utf8'))
            .join('\n');
        const components = exportedComponents();
        expect(components.length).toBeGreaterThan(40);

        const missing = components.filter((name) => !new RegExp(`<${name}\\b`, 'u').test(preview));

        // Drawn by `TwoFactorSignInStep` and `TwoFactorSettings`, which are there.
        const inside = ['TotpSetup', 'TwoFactorChallengeForm', 'TwoFactorCodeField', 'TwoFactorEnrollment'];
        expect(missing.filter((name) => !inside.includes(name))).toEqual([]);
    });
});

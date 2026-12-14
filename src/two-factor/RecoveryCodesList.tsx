import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '../component/Button.js';
import { CheckboxField } from '../component/Field.js';
import { useTranslation } from '../i18n/use-translation.js';

import { downloadTextFile } from './download-text.js';
import { recoveryCodesFileName, recoveryCodesFileText } from './two-factor-code.js';
import { useCopy } from './use-copy.js';

interface RecoveryCodesListProps {
    codes: readonly string[];
    /** Names the downloaded file and its first line: "Recovery codes for {product}". */
    productName: string;
    /** After "I have saved them": the codes leave the screen for good. */
    onDone: () => void;
}

/**
 * The recovery codes, shown once. Copy and Download (.txt) keep them; "Done" waits until the person says they saved
 * them, because nothing can show them again and a person who closes this without saving them has no way back in if
 * the phone is lost.
 */
export function RecoveryCodesList({ codes, productName, onDone }: Readonly<RecoveryCodesListProps>): React.JSX.Element {
    const { t } = useTranslation();
    const [hasSaved, setHasSaved] = useState(false);
    const { copiedKey, failedKey, copy } = useCopy();
    const headingId = useId();
    const heading = useRef<HTMLHeadingElement>(null);

    // The codes replace whatever form was on screen; the heading takes focus so a screen reader starts here.
    useEffect(() => {
        heading.current?.focus();
    }, []);

    const fileText = (): string =>
        recoveryCodesFileText(
            t('shell.two-factor.recovery-codes.file-heading', { product: productName }),
            t('shell.two-factor.recovery-codes.file-note'),
            codes,
        );

    return (
        <div className="flex flex-col gap-4" role="group" aria-labelledby={headingId}>
            <h3 id={headingId} ref={heading} tabIndex={-1} className="text-h3 font-semibold text-ink outline-hidden">
                {t('shell.two-factor.recovery-codes.heading')}
            </h3>
            <p className="text-body text-ink-soft">{t('shell.two-factor.recovery-codes.body')}</p>
            <ol className="grid grid-cols-1 gap-2 rounded-lg border border-line bg-sunken p-4 font-mono text-body text-ink min-[22rem]:grid-cols-2">
                {codes.map((code) => (
                    <li key={code} className="break-all tabular-nums">
                        {code}
                    </li>
                ))}
            </ol>
            <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => copy('codes', codes.join('\n'))}>
                    {t(copiedKey === 'codes' ? 'shell.two-factor.copied' : 'shell.two-factor.recovery-codes.copy')}
                </Button>
                <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadTextFile(recoveryCodesFileName(productName), fileText())}
                >
                    {t('shell.two-factor.recovery-codes.download')}
                </Button>
            </div>
            {failedKey === 'codes' && (
                <p role="alert" className="text-small text-critical">
                    {t('shell.two-factor.copy-failed')}
                </p>
            )}
            <CheckboxField
                label={t('shell.two-factor.recovery-codes.saved')}
                checked={hasSaved}
                onChange={setHasSaved}
            />
            <div>
                <Button variant="primary" onClick={onDone} disabled={!hasSaved}>
                    {t('shell.two-factor.recovery-codes.done')}
                </Button>
            </div>
        </div>
    );
}

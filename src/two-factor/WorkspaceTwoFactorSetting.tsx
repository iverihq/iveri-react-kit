import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { Badge } from '../component/Badge.js';
import { Button } from '../component/Button.js';
import { Panel } from '../component/Panel.js';
import { Skeleton } from '../component/Skeleton.js';
import { useTranslation } from '../i18n/use-translation.js';

import {
    WORKSPACE_TWO_FACTOR_REFUSAL_KEY,
    workspaceTwoFactorRefusalOf,
    type WorkspaceSecuritySettings,
    type WorkspaceTwoFactorApi,
} from './workspace-two-factor.js';

interface WorkspaceTwoFactorSettingProps {
    api: WorkspaceTwoFactorApi;
    /**
     * Whether the person may change the rule (`tenant:update`, an owner or an admin). False shows the rule and says who
     * can change it. Identity refuses anybody else anyway; this only keeps a button from being offered in vain.
     */
    canChange?: boolean;
}

type Mode = { name: 'idle' } | { name: 'confirm'; requires: boolean };

/**
 * "Two-step verification for everyone" on a company panel's settings page: whether the workspace requires a second
 * step to sign in, and, for somebody allowed to, turning that on or off behind a confirmation that says what follows.
 * Iveri's operator workspace always requires it, so there the rule is shown locked and nothing is offered.
 *
 * Self-contained like `TwoFactorSettings`: it reads the rule through `api.read` and shows what `api.update` answered.
 * Strings are `web-shell`'s `shell.workspace-two-factor.*`.
 */
export function WorkspaceTwoFactorSetting({
    api,
    canChange = true,
}: Readonly<WorkspaceTwoFactorSettingProps>): React.JSX.Element {
    const { t } = useTranslation();
    const [settings, setSettings] = useState<WorkspaceSecuritySettings | null>(null);
    const [hasLoadFailed, setHasLoadFailed] = useState(false);
    const [mode, setMode] = useState<Mode>({ name: 'idle' });
    const [doneKey, setDoneKey] = useState<string | null>(null);
    const [errorKey, setErrorKey] = useState<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [wasRefusedLocked, setWasRefusedLocked] = useState(false);
    const statusLine = useRef<HTMLParagraphElement>(null);
    const openButton = useRef<HTMLButtonElement>(null);
    const confirmButton = useRef<HTMLButtonElement>(null);
    const headingId = useId();

    const load = useCallback(async (): Promise<void> => {
        setHasLoadFailed(false);

        try {
            setSettings(await api.read());
        } catch {
            setHasLoadFailed(true);
        }
    }, [api]);

    useEffect(() => {
        let isCurrent = true;

        api.read().then(
            (loaded) => {
                if (isCurrent) setSettings(loaded);
            },
            () => {
                if (isCurrent) setHasLoadFailed(true);
            },
        );

        return (): void => {
            isCurrent = false;
        };
    }, [api]);

    useEffect(() => {
        if (doneKey !== null) statusLine.current?.focus();
    }, [doneKey]);

    useEffect(() => {
        if (mode.name === 'confirm') confirmButton.current?.focus();
    }, [mode]);

    const open = (): void => {
        if (settings === null) return;

        setDoneKey(null);
        setErrorKey(null);
        setMode({ name: 'confirm', requires: !settings.twoFactorRequired });
    };

    const cancel = (): void => {
        if (isBusy) return;

        setMode({ name: 'idle' });
        setErrorKey(null);
        // The button that opened the confirmation is back once it closes.
        requestAnimationFrame(() => openButton.current?.focus());
    };

    const confirm = (requires: boolean): void => {
        setIsBusy(true);
        setErrorKey(null);
        api.update(requires)
            .then(
                (stored) => {
                    setSettings(stored);
                    setMode({ name: 'idle' });
                    setDoneKey(
                        stored.twoFactorRequired
                            ? 'shell.workspace-two-factor.done.required'
                            : 'shell.workspace-two-factor.done.optional',
                    );
                },
                (error: unknown) => {
                    const refusal = workspaceTwoFactorRefusalOf(error);

                    if (refusal === 'locked') {
                        // The rule cannot change here: show it locked, the refusal in place of the locked note, and
                        // nothing more to press. Identity's operator workspace always requires it.
                        setMode({ name: 'idle' });
                        setSettings({ twoFactorRequired: true, isLocked: true });
                        setWasRefusedLocked(true);

                        return;
                    }

                    setErrorKey(
                        refusal === null
                            ? 'shell.workspace-two-factor.error.failed'
                            : WORKSPACE_TWO_FACTOR_REFUSAL_KEY[refusal],
                    );
                },
            )
            .finally(() => setIsBusy(false));
    };

    let body: React.JSX.Element;

    if (settings === null) {
        body = hasLoadFailed ? (
            <div className="flex flex-col items-start gap-3">
                <p role="alert" className="text-body text-ink">
                    {t('shell.workspace-two-factor.load-failed')}
                </p>
                <Button variant="secondary" onClick={() => void load()}>
                    {t('shell.two-factor.retry')}
                </Button>
            </div>
        ) : (
            <div aria-busy="true">
                <Skeleton className="h-12" />
            </div>
        );
    } else {
        const isRequired = settings.twoFactorRequired;
        let note: string | null = null;

        if (settings.isLocked) {
            note = t(wasRefusedLocked ? WORKSPACE_TWO_FACTOR_REFUSAL_KEY.locked : 'shell.workspace-two-factor.locked');
        } else if (!canChange) {
            note = t('shell.workspace-two-factor.read-only');
        }

        body = (
            <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-body font-semibold text-ink">{t('shell.workspace-two-factor.rule')}</h3>
                            <Badge tone={isRequired ? 'positive' : 'neutral'} hasDot>
                                {t(
                                    isRequired
                                        ? 'shell.workspace-two-factor.required'
                                        : 'shell.workspace-two-factor.optional',
                                )}
                            </Badge>
                        </div>
                        <p className="text-small text-muted">
                            {t(
                                isRequired
                                    ? 'shell.workspace-two-factor.required.description'
                                    : 'shell.workspace-two-factor.optional.description',
                            )}
                        </p>
                        {note !== null && (
                            <p role={wasRefusedLocked ? 'alert' : undefined} className="text-small text-info">
                                {note}
                            </p>
                        )}
                    </div>
                    {!settings.isLocked && canChange && mode.name === 'idle' && (
                        <div className="flex shrink-0 flex-wrap gap-2">
                            <Button
                                ref={openButton}
                                variant={isRequired ? 'secondary' : 'primary'}
                                size="sm"
                                onClick={open}
                            >
                                {t(
                                    isRequired
                                        ? 'shell.workspace-two-factor.turn-off'
                                        : 'shell.workspace-two-factor.turn-on',
                                )}
                            </Button>
                        </div>
                    )}
                </div>
                {mode.name === 'confirm' && (
                    <section
                        aria-labelledby={headingId}
                        className="flex flex-col gap-3 rounded-control border border-line bg-raised p-4"
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                event.stopPropagation();
                                cancel();
                            }
                        }}
                    >
                        <h3 id={headingId} className="text-body font-semibold text-ink">
                            {t(
                                mode.requires
                                    ? 'shell.workspace-two-factor.confirm-on.title'
                                    : 'shell.workspace-two-factor.confirm-off.title',
                            )}
                        </h3>
                        <p className="text-small text-ink-soft">
                            {t(
                                mode.requires
                                    ? 'shell.workspace-two-factor.confirm-on.body'
                                    : 'shell.workspace-two-factor.confirm-off.body',
                            )}
                        </p>
                        {errorKey !== null && (
                            <p role="alert" className="text-small text-critical">
                                {t(errorKey)}
                            </p>
                        )}
                        <div className="flex flex-wrap gap-3">
                            <Button
                                ref={confirmButton}
                                variant={mode.requires ? 'primary' : 'danger'}
                                isLoading={isBusy}
                                onClick={() => confirm(mode.requires)}
                            >
                                {t(
                                    mode.requires
                                        ? 'shell.workspace-two-factor.turn-on'
                                        : 'shell.workspace-two-factor.turn-off',
                                )}
                            </Button>
                            <Button variant="ghost" onClick={cancel} disabled={isBusy}>
                                {t('shell.two-factor.cancel')}
                            </Button>
                        </div>
                    </section>
                )}
                {mode.name === 'idle' && errorKey !== null && (
                    <p role="alert" className="text-small text-critical">
                        {t(errorKey)}
                    </p>
                )}
            </div>
        );
    }

    return (
        <Panel title={t('shell.workspace-two-factor.title')} description={t('shell.workspace-two-factor.intro')}>
            <div className="flex flex-col gap-4">
                {doneKey !== null && mode.name === 'idle' && (
                    <p
                        ref={statusLine}
                        tabIndex={-1}
                        role="status"
                        className="rounded-control border border-positive/20 bg-positive-soft px-3 py-2 text-small text-positive outline-hidden"
                    >
                        {t(doneKey)}
                    </p>
                )}
                {body}
            </div>
        </Panel>
    );
}

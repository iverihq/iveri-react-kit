import { forwardRef, useId } from 'react';

import { cn } from '../common/index.js';
import { FOCUS_RING } from '../component/Button.js';

import { normalizeTwoFactorCode, TWO_FACTOR_CODE_LENGTH } from './two-factor-code.js';
import type { TwoFactorMethod } from './two-factor.type.js';

interface TwoFactorCodeFieldProps {
    label: string;
    method: TwoFactorMethod;
    value: string;
    /** Receives the code already normalised: digits only for a six-digit code, no spaces for a recovery code. */
    onChange: (code: string) => void;
    hint?: string;
    error?: string;
    /**
     * While the code is being checked: read-only, never disabled. A disabled field drops focus and cannot take it back
     * until it is enabled again, so after a wrong code the person would have to click back into it; a read-only one
     * keeps the cursor where the next code goes.
     */
    isSending?: boolean;
}

/**
 * One field for a code, not six boxes: one box pastes whole, autofills whole from the phone's keyboard
 * (`autocomplete="one-time-code"`) and reads as one field to a screen reader. A six-digit code opens the numeric
 * keyboard and is set large and spaced in the monospaced face, so a misread digit is easy to spot.
 */
export const TwoFactorCodeField = forwardRef<HTMLInputElement, TwoFactorCodeFieldProps>(function TwoFactorCodeField(
    { label, method, value, onChange, hint, error, isSending = false },
    ref,
) {
    const controlId = useId();
    const descriptionId = useId();
    const hasError = error !== undefined && error.length > 0;
    const isDigits = method !== 'recovery-code';

    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={controlId} className="text-label font-medium text-ink-soft">
                {label}
            </label>
            <input
                ref={ref}
                id={controlId}
                name={isDigits ? 'one-time-code' : 'recovery-code'}
                type="text"
                inputMode={isDigits ? 'numeric' : 'text'}
                pattern={isDigits ? '[0-9]*' : undefined}
                autoComplete={isDigits ? 'one-time-code' : 'off'}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={isDigits ? TWO_FACTOR_CODE_LENGTH + 4 : 64}
                value={value}
                readOnly={isSending}
                aria-busy={isSending || undefined}
                aria-invalid={hasError}
                aria-describedby={hasError || hint !== undefined ? descriptionId : undefined}
                onChange={(event) => onChange(normalizeTwoFactorCode(event.target.value, method))}
                className={cn(
                    'min-h-12 w-full rounded-control border bg-surface px-3 py-2 font-mono text-ink',
                    'shadow-[inset_0_1px_2px_rgb(17_23_41_/_0.04)] transition-[border-color,box-shadow] duration-fast ease-standard',
                    'hover:border-line-strong focus:border-accent read-only:bg-raised read-only:text-muted',
                    isDigits ? 'text-center text-h2 tracking-[0.5em] tabular-nums' : 'text-body',
                    hasError ? 'border-critical' : 'border-line',
                    FOCUS_RING,
                )}
            />
            {hasError ? (
                <p id={descriptionId} role="alert" className="text-small text-critical">
                    {error}
                </p>
            ) : (
                hint !== undefined && (
                    <p id={descriptionId} className="text-small text-muted">
                        {hint}
                    </p>
                )
            )}
        </div>
    );
});

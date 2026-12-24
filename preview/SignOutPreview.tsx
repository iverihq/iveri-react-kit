import { useState } from 'react';
import { MemoryRouter } from 'react-router';

import { Button, LocaleProvider, SignOutBoundary, useSignOut } from '../src/index.js';
import { ProductShell } from '../src/shell/index.js';

import { previewCatalog, previewLocale } from './preview-catalog.js';

const icon = (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M3 5h14M3 10h14M3 15h9" strokeLinecap="round" />
    </svg>
);

type Answer = 'works' | 'fails' | 'hangs';

/** `?sign-out`: the account menu's Sign out against a server that works, refuses or never answers. */
function SignOutPage(): React.JSX.Element {
    const [isSignedIn, setIsSignedIn] = useState(true);
    const [answer, setAnswer] = useState<Answer>('fails');
    const signOut = useSignOut({
        isSignedIn,
        endSession: async () => {
            if (answer === 'hangs') await new Promise(() => undefined);
            await new Promise((resolve) => setTimeout(resolve, 150));
            if (answer === 'fails') throw new Error('unreachable');
        },
        onSignedOut: () => {
            setIsSignedIn(false);
        },
    });

    return (
        <SignOutBoundary signOut={signOut}>
            {isSignedIn ? (
                <ProductShell
                    productName="Iveri"
                    items={[{ to: '/', label: 'Home', icon }]}
                    user={{ name: 'Nino' }}
                    onSignOut={() => void signOut.signOut()}
                >
                    <h1 className="p-4 pb-0 text-h2 font-bold">Iveri</h1>
                    <div className="flex gap-2 p-4">
                        {(['works', 'fails', 'hangs'] as const).map((choice) => (
                            <Button
                                key={choice}
                                variant={choice === answer ? 'primary' : 'secondary'}
                                onClick={() => {
                                    setAnswer(choice);
                                }}
                            >
                                {choice}
                            </Button>
                        ))}
                    </div>
                </ProductShell>
            ) : (
                <div className="p-4">
                    <Button
                        onClick={() => {
                            setIsSignedIn(true);
                        }}
                    >
                        signed out: sign in
                    </Button>
                </div>
            )}
        </SignOutBoundary>
    );
}

export function SignOutPreview(): React.JSX.Element {
    return (
        <LocaleProvider catalog={previewCatalog()} initialLocale={previewLocale()}>
            <MemoryRouter>
                <SignOutPage />
            </MemoryRouter>
        </LocaleProvider>
    );
}

import { useState } from 'react';
import { MemoryRouter } from 'react-router';

import { Button, LocaleProvider, SignOutBoundary, useSignOut } from '../src/index.js';
import { ProductShell } from '../src/shell/index.js';

const MESSAGES = {
    ka: {
        'shell.account': 'ანგარიში',
        'shell.language': 'ენა',
        'shell.sign-out': 'გასვლა',
        'shell.sign-out.working': 'მიმდინარეობს გასვლა…',
        'shell.sign-out.failed.title': 'ანგარიში ისევ ღიაა',
        'shell.sign-out.failed.body':
            'გასვლა ვერ მოხერხდა, ამიტომ ანგარიშის გახსნას შეძლებს ყველა, ვინც ამ ბრაუზერს გამოიყენებს. საჭიროა კავშირის შემოწმება და ხელახლა ცდა.',
        'shell.sign-out.failed.retry': 'ხელახლა ცდა',
        'shell.sign-out.failed.stay': 'სისტემაში დარჩენა',
    },
    ru: {
        'shell.account': 'Аккаунт',
        'shell.language': 'Язык',
        'shell.sign-out': 'Выйти',
        'shell.sign-out.working': 'Выходим…',
        'shell.sign-out.failed.title': 'Вы всё ещё в системе',
        'shell.sign-out.failed.body':
            'Выйти не удалось, поэтому любой, кто воспользуется этим браузером, сможет открыть ваш аккаунт. Проверьте подключение и попробуйте снова.',
        'shell.sign-out.failed.retry': 'Повторить',
        'shell.sign-out.failed.stay': 'Остаться в системе',
    },
};

const CATALOG = {
    generatedAt: '2026-12-22T00:00:00.000Z',
    sourceLocale: 'ka',
    versions: {},
    locales: [
        { code: 'ka', englishName: 'Georgian', nativeName: 'ქართული' },
        { code: 'ru', englishName: 'Russian', nativeName: 'Русский' },
    ],
    messages: MESSAGES,
};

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
        <LocaleProvider catalog={CATALOG} storageKey="sign-out-preview">
            <MemoryRouter>
                <SignOutPage />
            </MemoryRouter>
        </LocaleProvider>
    );
}

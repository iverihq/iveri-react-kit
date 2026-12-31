# @iveri/react-kit

The Iveri design foundation and the shared React primitives every panel is built from.

## Entry points

```text
@iveri/react-kit            the components and the i18n runtime, as native ES modules
@iveri/react-kit/map        RouteMap, a map of a route's stops. `maplibre-gl` is an optional peer
@iveri/react-kit/shell      AdminShell, ProductShell, PageErrorBoundary, PageTop, SkipLink with MainContent, and
                            ButtonLink. `react-router` is an optional peer
@iveri/react-kit/licence    LicenceBadge and LicencePanel, a company's product licence in a
                            product backoffice. `@iveri/contracts` is an optional peer
@iveri/react-kit/realtime   openRealtimeSocket and openRealtimeSubscription, a socket to the
                            realtime gateway that survives a stale token. `socket.io-client`
                            and `@iveri/contracts` are optional peers. It reaches nothing else,
                            React included, so a React Native app takes it too
@iveri/react-kit/dates      dates, ranges, relative time, numbers, units and money, right in Georgian in every
                            browser. Reaches no package: no React, no DOM
@iveri/react-kit/search     finds a name typed in Georgian, Russian or Latin letters. Reaches no package either
@iveri/react-kit/theme-check
                            findUnknownThemeClasses, for an app's spec: the colour and
                            type-size classes its source names that the theme does not define
@iveri/react-kit/theme.css  the Tailwind 4 theme: typefaces, tokens, type scale, elevation,
                            motion and the base layer
```

It depends on `@iveri/contracts` only as an **optional peer**, reached from `/licence` and `/realtime` alone, so
the root never needs it and a consumer's own copy is the only one installed — see `CLAUDE.md` —
and on `@iveri/nest-sdk` never. Its only runtime dependencies are the three
self-hosted font packages the theme imports and `intl-messageformat`. React 19 is the peer; `react-dom` is an
optional one, because no module here imports it and a phone app installs the kit for `/realtime` alone.

## Checking an app uses only the theme's colours

Tailwind drops a class whose colour the theme does not define, without a word: `text-danger`
compiles to nothing and an error line renders in the inherited ink. Every app carries one spec:

```ts
// src/theme-colours.spec.ts
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { findUnknownThemeClasses } from '@iveri/react-kit/theme-check';
import { expect, it } from 'vitest';

it('uses only colours and type sizes the theme defines', () => {
    const sources = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.spec.{ts,tsx}'], {
        query: '?raw',
        import: 'default',
        eager: true,
    });
    const css = readFileSync(resolve(import.meta.dirname, 'index.css'), 'utf8');

    expect(css).toContain('tailwindcss');
    expect(findUnknownThemeClasses(sources, { css: [css] })).toEqual([]);
});
```

**Read `index.css` from disk, never `import css from './index.css?raw'`**: Vitest hands every stylesheet
import back as an empty string, `?raw` included, so the app's own names would silently not count. The
`toContain` proves the file was read.

Passing `index.css` makes the app's own `@theme` names (`--color-brass`, `--shadow-soft`) count.
Use a token the theme has — `critical`, `caution`, `positive`, `accent`, `sunken` — rather than a
Tailwind palette colour, and `text-white` on a filled status colour, as the kit's danger button does.

## Adopting it in an app

Tailwind 4 through its Vite plugin, and two lines of CSS:

```css
/* src/index.css */
@import 'tailwindcss';
@import '@iveri/react-kit/theme.css';
```

```ts
// vite.config.ts
plugins: [react(), tailwindcss()],
```

No `tailwind.config`, no PostCSS config, no `content` list. The theme declares
`@source '../dist'` relative to itself, so Tailwind scans the kit's components wherever the
package is installed — without that every shared button would arrive unstyled, which is how
`delivery-web` once shipped visibly broken controls.

### What changed from 0.8 (Tailwind 3)

- `./styles.css` and `./tailwind-preset` are gone; `./theme.css` replaces both.
- Colours are hex. An opacity modifier (`bg-accent/10`) is built with `color-mix()`, so
  hand-written CSS reads `var(--color-accent)`, never `rgb(var(--color-accent))`.
- Tailwind 4 changed three defaults the kit puts back for every app: an uncoloured `border` is
  `line` (not `currentColor`), a button has the pointer cursor, and `rounded-sm` is now
  `rounded-xs` (2px). Tailwind 4's `outline-none` no longer hides an outline only visually; the
  kit uses `outline-hidden`.
- `shadow-sm`…`xl` are the kit's own, as before, so **do not accept `@tailwindcss/upgrade`'s
  rename of `shadow-sm` to `shadow-xs`** — that rename is for Tailwind's default scale.

## The foundation

### Typefaces are loaded, which they were not

Every panel's theme named `Inter` and **nothing anywhere loaded it** — no `@font-face`, no
Google Fonts link, no `@fontsource` package — so each one rendered in whatever UI font the
operating system supplies, differently on every machine, and the whole type scale in
`design-system/design.md` described a face the product had never once displayed.

They are **self-hosted** rather than fetched from a CDN: a font request to a third party happens
on every page load, fails with the laptop offline, and is a question we would rather not have to
answer for an EU customer.

⚠ **`Inter` carries no Georgian.** It ships latin, latin-ext, cyrillic, greek and vietnamese, so
English and Russian render in it and Georgian silently falls through — and the fleet ships all
three languages. `Noto Sans Georgian` is in both font stacks for that reason, and a spec asserts
it, because an "upgrade" that tidies the stack would break one language in three.

`font-display` is a tighter cut of the same family, for headings only. A tighter cut rather than
a second voice, which is what keeps a display face out of an ordinary product screen.

### Tokens are declared once

Each app used to carry its own copy of the token block, which had already drifted into **four
variants** — two with a different accent, and all six with `--color-faint` set to `--color-muted`'s
value, so the three text levels the standard describes were two wearing three names. `--color-info`
equalled `--color-accent` in four of them, which made an info badge and an accent badge the same
badge.

`src/theme/design-foundation.spec.ts` pins all of it: every colour the package holds is declared;
the text levels are four different colours; `info` is not the accent; every imported font package
is installed; and Georgian is covered. `src/theme/theme-compile.spec.ts` then **compiles the theme
with Tailwind 4** and asks for every utility the kit promises — a background, text and border class
for every colour, the radii, durations, easings, type scale, shadows and animations — because a
variable that is declared is not evidence of a class that is generated: Tailwind 4 reads
durations from `--transition-duration-*`, and a theme spelling them the Tailwind 3 way declares a
value and generates nothing.

**The values come from `@iveri/tokens`**, which is also what the Expo apps read. Those apps used to
hold a hand-maintained copy of this palette — three copies in all, each with a spec, and each spec
saying in its own comment that it could not see drift against the others.

**`styles/tokens.css` is generated** by `scripts/build-theme.mjs` (`pnpm theme`), and `pnpm build`
fails when the committed file is not what the package generates. 0.8.0 declined to generate the
stylesheet because it was mostly reasoning; the reasoning now lives in the hand-written
`styles/theme.css`, so the generated half holds values only and there is nothing to template.

### The product voice is eight more tokens

`hero`, `hero-ink`, `hero-critical`, `gold`, `gold-hover`, `gold-line`, `gold-soft`, `gold-ink`.
Taxi, Delivery and the shop open on a navy card with a gold rule; an admin console does not, which
is why they are a separate export in `@iveri/tokens` and why no panel should reach for them.

`taxi-web` and `delivery-web` wrote all eight as inline hex — twenty-five occurrences between
them, including a hero navy **three parts in 255** from the deep navy the palette already had and
a **one-part** near-miss of `accent-soft` used for the selected navigation item, while all four
admin panels had moved onto the real token.

### Beauty here is craft, not decoration

`design.md` forbids gradient backgrounds, glass cards, hero type in product screens and heavy
animation, and this foundation honours all of it. What it spends instead: real loaded type with
optical tracking at display sizes, a two-layer ink-tinted elevation scale, a genuine four-level
text hierarchy, tabular figures in every data column, and one motion scale so a 150ms hover never
sits beside a 300ms one.

**The radii, the elevation names and the motion scale are the standard's own**, by its own names
— `design-system/tokens.json`. The first version of this preset invented 10px, 14px, 180ms and
260ms where the standard already said 12px, 16px, 200ms and 320ms, which is a declaration
disagreeing with the thing it describes: the exact defect the rest of this foundation exists to
fix. A spec pins them, and says it cannot read that file, so a change has to be made in both
places deliberately.

The one gradient in the system is `Skeleton`'s sweep, which is a loading affordance rather than
decoration — and a sweep is used rather than a pulse because a pulsing block and a disabled block
look alike.

**There is no dark theme.** The token contract would carry one, but shipping `prefers-color-scheme`
across six panels nobody has reviewed in dark is how a product ships broken. It wants a pass of its
own.

⚠ **Which is why `:root` declares `color-scheme: light`.** A browser paints every control the page
does not draw itself — a checkbox, a radio, a `<select>`'s dropdown list, a date picker, the caret,
the autofill wash — in the **operating system's** palette unless told otherwise. On a machine in
dark mode that is a dark control on an entirely light page, and a bare checkbox renders as a filled
black square. All six panels had it, in three of them on a visible control; it is invisible to
anyone working in light mode, which is why it shipped. The gallery carries a deliberately unstyled
checkbox so the base layer is proved rather than assumed.

## Components

```text
Avatar  Badge  Button  CheckboxField  ConfirmDialog  Dialog  EmptyState  Field  InlineConfirm  PageHeader  Panel
SegmentedControl  SelectField  Skeleton  SkeletonRows  SkeletonText  Spinner  StatCard  Table
TextAreaField  TextField
SignInLayout  PasswordResetRequestForm  PasswordResetConfirmForm  DeleteAccountForm
TwoFactorSignInStep  TwoFactorChallengeForm  TwoFactorEnrollment  TwoFactorSettings  TotpSetup
RecoveryCodesList  TwoFactorCodeField  WorkspaceTwoFactorSetting
initialsOf  cn  FOCUS_RING
```

`Table` is deliberately **compositional** — `Table`, `TableHead`, `TableBody`, `TableRow`,
`TableHeaderCell`, `TableCell` — rather than a column-config component, so a page adopts it one
table at a time. A config-driven table would mean rewriting every page that has one before any of
it could ship.

### Nothing scrolls sideways (0.39.0)

A `Table`, a row of `Tabs` and `ProductShell`'s laptop bar each fit the width they are given, in every language:

- **`Table` is a table only while it fits**, its text wrapped between words. Past that it hides the columns whose
  `TableHeaderCell` says `priority="low"`, and each row gets a toggle opening their values in a line under it; when even
  that does not fit, each row is a card, the `isPrimary` cell its title and every other value a "Column name: value"
  line named from the header. `stackBelow` (`'40rem'`, `'600px'` or pixels) makes it cards below that container width
  whatever it measures. An existing table needs no change; a low-priority column's cells must be `TableCell`s placed
  directly in the row. The toggle's words are `web-shell`'s `shell.table.*` (English outside a `LocaleProvider`).
- **`Tabs` and the bar keep what fits and put the rest under More** at the end, the selected tab or the current page
  always in the row. The arrow keys, Home and End move between the tabs and More; More opens on Enter, Space or the
  arrows, and Escape gives focus back to it. `Tabs` takes `moreLabel`, else `shell.more`, else "More".
- **The theme no longer lets `main section > div` scroll sideways.** A hand-written `<table>` that relied on it now
  overflows its card: use the kit's `Table`. A code block keeps `overflow-x: auto` of its own.

`?layout` in the gallery (`pnpm preview`, `&lang=ru` or `&lang=ka`) draws all three at their longest.

Three rules the components encode, each with a spec:

- **A status badge always renders its label**, so the dot is an accelerator for scanning a column
  and never the signal itself.
- **`StatCard` colours a delta by whether the metric improved**, not by which way it points. The
  caller passes `isGoodWhen`, because an up arrow on a failure count coloured green is worse than
  no colour at all.
- **`SegmentedControl` is a radio group**, so arrow keys move through it and a screen reader
  announces the position — behaviour a row of buttons does not have and would have to fake.

### Dialogs, and rows that are loading (2026-12-24)

```tsx
{
    isAdding && (
        <Dialog
            title={t('clients.add')}
            onClose={close}
            onSubmit={form.handleSubmit(save)}
            isBusy={isSaving}
            footer={
                <Button type="submit" variant="primary" isLoading={isSaving}>
                    {t('clients.save')}
                </Button>
            }
        >
            <TextField label={t('clients.name')} autoFocus {...form.register('name')} />
        </Dialog>
    );
}
```

- **Render a `Dialog` only while it is open**, and outside any other `<form>`. The title and the footer stay in sight while
  the content scrolls. With `onSubmit` the whole dialog is one form (`noValidate`: your own messages, in the reader's
  language). `size` is `sm`, `md`, `lg`, or `xl` for a picture or a table to read.
- Escape, the close button and a press outside call `onClose`. A press outside does nothing once something was typed, and
  nothing closes it while `isBusy`.
- **`ConfirmDialog`** is one question: `title`, `children` (what will happen), `confirmLabel`, `cancelLabel`, `isDanger`,
  `isPending`, and `error`, a sentence of yours that stays in the dialog.
- **`SkeletonRows`** (`label`, `rows`, `columns`) stands in for a list or a table that is loading.

The close button's name is `web-shell`'s `shell.close`. `?dialog` in the gallery draws all three (`&lang=ru`).

### Keyboard and screen readers (2026-12-24)

`pnpm test:a11y` opens the preview in the Chrome that is installed here (it downloads none) and checks:

- **`components.spec.ts`**: axe over every component, at 375 and 1280, in Georgian, and in Russian and English where the
  preview has them;
- **`keyboard.spec.ts`**: every stop of the Tab key is marked and not behind a bar, focus stays in what is open, Escape
  closes it and focus goes back to the button that opened it;
- **`motion.spec.ts`**: the sidebar moves only when somebody folds it;
- **`coverage.spec.ts`**: every exported component is drawn in `preview/`. **A new component needs a place there**;
  `PartsPreview.tsx` (`?parts`) is for those without a page of their own.

What an app gets with no code: both shells offer "Skip to the page" as the first stop of Tab, once the app's catalogue has
`web-shell`'s `shell.skip-to-content`; the page's `<main>` is the shell's, so **a page inside a shell draws none of its own**.
A `TableRow` with `onClick` is pressed with Enter or Space too. Where the row opens a page, put a link in its `isPrimary`
cell: the link is then the one stop, and a screen reader says where it leads.

`EmptyState` takes `headingLevel` where it is the whole page and so carries its heading. It looks the same.

### The keyboard's place, and what a site takes (0.51.0)

Raising the version changes nothing a site has to look at. It repairs three things by itself: an Enter that is still held
down no longer answers a question that has just come up in the page, or picks the first result of the search box;
`useKeptFocus` passes over a link that is hidden from a screen reader; and on a phone narrower than 375 no word of
`ProductShell`'s tabs is broken. The rest is taken by hand:

```tsx
import { useKeptFocus, useOpenedForm } from '@iveri/react-kit';
import { PageTop } from '@iveri/react-kit/shell';

function App() {
    useKeptFocus(); // once; most sites have it
    useOpenedForm(); // once; into a form that a key has opened in the page

    return (
        <BrowserRouter>
            <PageTop movesFocus />
            <Routes>…</Routes>
        </BrowserRouter>
    );
}
```

- **`PageTop`**, once inside the router, opens another page at its top. Without it a row opened from far down a list begins in
  the middle of its page. With **`movesFocus`** the keyboard goes to the new page's `<h1>` too, or to `<main>` until there is
  one, also when the link that opened it stays, as in a menu. Back, a filter and `#part` keep the reader's place; so does a page
  that puts the focus somewhere itself. It needs an `<h1>` inside `<main>`, and `useKeptFocus` beside it, which follows a
  heading that is drawn again after loading. Where a phone hides a list, heading and all, for what was opened from it, the
  keyboard goes to `<main>`; on a laptop, where the list stays, it stays on the row.
- **`<PageTop hasLanguageInPath />`** where every address begins with its language (`/ka/prices`): another language is then the
  same page.
- **Leave `PageTop` out where a list stays beside its detail page** (an inbox): opening a row there is not another page.
- **`useOpenedForm`** does nothing for a mouse or a finger, for a dialog, or for a form that focuses one of its own fields.

| In the place of                                           | Take                                                                   |
| --------------------------------------------------------- | ---------------------------------------------------------------------- |
| `<Link><Button>…</Button></Link>`, or an own copy         | `<ButtonLink to="/new" variant="primary">` from `/shell`               |
| a "Sure? Yes / No" drawn in the page                      | `<InlineConfirm confirmLabel cancelLabel onConfirm onClose>`           |
| an own skip link, on a site without one of the two shells | `<SkipLink />` first on the page, and `<MainContent>` for its `<main>` |
| an own `scrollTo` or `main.focus()` on a change of page   | `<PageTop movesFocus />`                                               |

`ButtonLink` has `Button`'s `variant`, `size`, `isBlock` and icons, and everything of a `Link`. `InlineConfirm` starts on the
way out and Escape takes it too; `isDanger`, `isPending`, `error` and `size` are `ConfirmDialog`'s and `Button`'s, and
`hasFrame={false}` drops its box inside a row. `SkipLink` reads `web-shell`'s `shell.skip-to-content` and draws nothing without
it. **Take the site's own copy out in the same change**, or two things move the focus. `?pages` in the gallery is a small site
with all of them.

### The name of the browser's tab (2026-12-24)

"Companies · Iveri console" instead of the same product name on every page: it tells ten open tabs, the browser's history and
a screen reader's list of windows apart. One wrapper, inside `LocaleProvider` and around the router:

```tsx
<PageTitleProvider productName={t('auth.product')}>
    <BrowserRouter>…</BrowserRouter>
</PageTitleProvider>
```

That alone names every page that is in the navigation of `AdminShell` or `ProductShell`, by its label there, in the reader's
language. A page that is not there (signing in, a new password) or needs a closer name says so:

```tsx
usePageTitle({ headingKey: 'login.title' });
```

- **It takes a key and no values, never a text.** A title stays in the browser's history, in tabs synced to other devices and
  on a shared screen, so a client's name, a phone number or a ticket must not be able to get there. A page whose heading is a
  name passes the general word: `usePageTitle({ headingKey: 'client.title' })`, "Client". Where the navigation's word
  ("Clients") is good enough, it passes nothing.
- The key is written under a property ending in `Key`, so each app's `catalog.spec.ts` sees it.
- Leaving the page gives the title back. Of two pages one inside the other the inner one names the tab.
- `useTitleCount(waiting)` puts "(3)" in front, for somebody who has another tab in front; `useTitleCount(20, true)` says "(20+)".
- **An app that wraps itself takes out its own `document.title = …`**, or the two overwrite each other. Without the wrapper
  nothing changes, and the two hooks do nothing, so a page can still be tested alone.
- A public page that search engines read has its own title and description from its server; this is not for it.

### Forgot password (0.26.0)

`SignInLayout` takes `forgotPasswordHref` (and `onForgotPassword`, to navigate with the app's router) and shows
"Forgot password?" under the form only when given. `PasswordResetRequestForm` asks for the workspace and the email and
then says the same sentence whatever the account, because `POST /auth/password-reset` reveals nobody;
`PasswordResetConfirmForm` is the page the email opens (`/reset-password?workspace=&token=`), refuses two passwords
that differ or one under `PASSWORD_MIN_LENGTH` before sending, and ends on "every session has ended". Both are
presentational: the app sends the two requests with its own identity client. Strings are `web-shell`'s
`shell.password-reset.*`, so an app re-pulls that namespace when it adopts them.

### Delete my account (0.32.0)

`DeleteAccountForm` is the account page's way out for a person who registered themselves. Closed, it is one sentence
and a "Delete my account" button; open, it says the deletion is permanent, shows the app's `keptNotice` (one sentence on
what the business keeps: the shop's orders, a clinic's records), and asks for the password. The app's `onDelete`
sends identity's `DELETE /auth/me` with `{ password }` and answers a `DeleteAccountOutcome`: 204 is `deleted`, a 403's
`details.reason` is `password-incorrect` or `not-self-registered`, 429 is `rate-limited`, anything else `failed`;
`deleteAccountOutcomeOf(error)` reads that from whatever the app's client threw, so `onDelete` is a `try` around the
request. A
wrong password keeps the form open with the field emptied and focused; `not-self-registered` says the company removes
the account and asks for nothing more. On `deleted` the app ends the session, clears what it keeps in the browser and
leaves the page. Escape and Cancel close it and forget the password. Strings are `web-shell`'s
`shell.delete-account.*`.

### A refused sign-in, in the reader's language (2026-12-14)

Every web app's sign-in form rendered identity's English (`Email or password is incorrect`) because its client passed a
service's message through verbatim. `signInRefusalOf(error)` reads what the app's client threw (a numeric `status`,
and `details.reason`) into a `SignInRefusal`, and `SIGN_IN_REFUSAL_KEY` names its `web-shell` sentence
(`shell.sign-in.refusal.*`):

| Refusal                 | From                                                 |
| ----------------------- | ---------------------------------------------------- |
| `credentials-incorrect` | `details.reason` `credentials-incorrect`, or any 401 |
| `workspace-inactive`    | `details.reason` `workspace-inactive` (403)          |
| `account-inactive`      | `details.reason` `account-inactive` (403)            |
| `rate-limited`          | 429                                                  |
| `unavailable`           | 502, 503, 504, or status 0 (nothing answered)        |

Anything else (a 400, a 500, a 403 naming no reason, which may be the BFF's CSRF refusal) is null, and the app says it
in its own fallback. An unknown workspace is `credentials-incorrect` on purpose: identity answers it exactly as a wrong
password, so sign-in is no oracle for which workspaces exist.

```tsx
} catch (error: unknown) {
    const refusal = signInRefusalOf(error);
    setSubmitError(
        refusal
            ? t(signInRefusalKey(refusal, { isWorkspaceShown: true }))
            : apiErrorText(error, t, { fallbackKey: 'auth.error.failed' }),
    );
}
```

`signInRefusalKey(refusal, { isWorkspaceShown })` picks the sentence: a form with no workspace field (a site signing
into one fixed workspace) gets `credentials-incorrect-email-only`, which names only the email and password.

**`SessionUnavailable`** is what a session provider shows when "who is signed in" failed because sign-in could not be
reached (`isSignInUnavailable(error)`), **instead of the sign-in page**: a BFF keeps the session through an identity
outage and answers 503 only when identity alone could renew it, so the person is very likely still signed in. It says
so and offers Try again (`onRetry`, the provider's own `me` request). Strings are `shell.session.unavailable.*`.

### Signing out (2026-12-22)

The session is the BFF's httpOnly cookie, so a page that clears itself and ignores a failed request shows a sign-in form
over a live session. `useSignOut` ends the session first and only then lets the app forget the person;
`SignOutBoundary` says when it did not work, for every sign-out button inside it.

```tsx
const signingOut = useSignOut({
    isSignedIn: principal !== null,
    endSession: authApi.logout, // must throw when the BFF did not answer a success
    onSignedOut: () => {
        setPrincipal(null);
        queryClient.clear();
    },
});
const logout = signingOut.signOut; // `true` once signed out, `false` when the person chose to stay

return (
    <AuthContext.Provider value={value}>
        <SignOutBoundary signOut={signingOut}>{children}</SignOutBoundary>
    </AuthContext.Provider>
);
```

The shells' account menu draws its button busy by itself; another button can read `useIsSigningOut()`. It needs a
`LocaleProvider` above it and `web-shell`'s `shell.sign-out.*` in the app's catalogue.

### A page that cannot be shown (2026-12-24)

`PageErrorBoundary` catches a fault in drawing a page, so the menu stays and the page area says that this page could not
be shown, with Try again and a link to the first page. Put it inside the shell, around the pages:

```tsx
import { AdminShell, PageErrorBoundary } from '@iveri/react-kit/shell';

<AdminShell {...shell}>
    <PageErrorBoundary homePath="/overview" onError={(error, componentStack) => report(error, componentStack)}>
        <Outlet />
    </PageErrorBoundary>
</AdminShell>;
```

- `homePath` is `/` when left out. The link is not shown on that page itself.
- `onError` is optional. The person never sees the technical message; React also writes it to the console.
- Opening another page is enough to leave the message. Try again reloads the window, which also fetches new scripts after
  a release. Pages loaded with `lazy` keep their `Suspense`, **inside** this component.
- It does not catch a failed request, a fault in a click handler or one in the shell itself.
- It needs a router and a `LocaleProvider` above it, and `web-shell`'s `shell.page-error.title`, `.body`, `.retry` and
  `.home` in the app's catalogue: pull the translations in the same change.

### Two-step verification (2026-12-14)

Every web client signs in through its BFF's `@iveri/nest-sdk/bff` routes, so the second step and the settings are the
same screens everywhere, presentational like the reset forms: the app passes its client's calls, the kit words every
refusal (`twoFactorRefusalOf`, `TWO_FACTOR_REFUSAL_KEY`) from `web-shell`'s `shell.two-factor.*`. The shapes
(`TwoFactorChallenge`, `TwoFactorStatus`, `TwoFactorTotpSetup`) are written out structurally and match
`@iveri/contracts/identity` 0.196, so the root still imports no contract.

**The sign-in page.** `POST /session/sign-in` answers the principal, `{ twoFactor: { methods, expiresAt } }` or
`{ twoFactorEnrollment: { expiresAt } }`. `useSignInStep` remembers which, and `TwoFactorSignInStep` replaces the
password form:

```tsx
const steps = useSignInStep<Principal>();

async function onSubmit(values: LoginFormValues): Promise<void> {
    const principal = steps.take(await auth.signIn(values)); // the principal, or null while a step shows
    if (principal !== null) await enter(principal);
}

<SignInLayout heading={t(steps.headingKey ?? 'auth.sign-in')} …>
    {steps.pending === null ? (
        <form>…</form>
    ) : (
        <TwoFactorSignInStep
            step={steps.pending}
            productName={t('auth.product')}
            api={{
                verify: (method, code) => bff.post('/session/sign-in/two-factor', { method, code }),
                sendEmailCode: () => bff.post('/session/sign-in/two-factor/email-code'),
                startEnrollment: () => bff.post('/session/sign-in/two-factor-enrollment/totp/setup', {}),
                confirmEnrollment: (setupId, code) =>
                    bff.post('/session/sign-in/two-factor-enrollment/totp/confirm', { setupId, code }),
            }}
            onSignedIn={(principal) => void enter(principal)}
            onRestart={steps.restart}
        />
    )}
</SignInLayout>;
```

- **One code field, not six boxes** (`autocomplete="one-time-code"`, numeric keyboard): it pastes and autofills whole.
  A six-digit code is sent at the sixth digit; a recovery code on submit.
- **A wrong code empties the field** and says the tries left (`details.attemptsLeft`); an expired sign-in (ten minutes,
  also timed on the page) or the fifth wrong code shows only "Sign in again". A bare 401 is not a wrong code here.
- **Email codes wait out the cool-down** (60 s, or the server's `retryAfterSeconds`); a method the server says this
  sign-in cannot use leaves the screen.
- **Enrollment asks no password** (it was typed a moment ago) and calls `onSignedIn` only after "I have saved these
  codes", so the app does not open over codes shown once.
- **Enrollment offers email codes beside the app** when the api also has `enrollmentStatus`
  (`GET /session/sign-in/two-factor-enrollment`) and `enableEnrollmentEmail`
  (`POST /session/sign-in/two-factor-enrollment/email`), and only while the person's address is confirmed
  (`email.available`, identity's rule). Email codes give no session: the recovery codes, then "Sign in again", and the
  next sign-in emails a code. Without the two calls, or when the status cannot be read, only the app is offered.

**The account page.** `<TwoFactorSettings api={…} productName={…} />` is a whole `Panel`: it reads
`GET /session/two-factor` itself and again after each change. Every change asks for the password; turning a method off
and new recovery codes also ask for a code (from the app, email or a recovery code). `api.sendEmailCode` is optional:
give it when the BFF relays `POST /auth/me/two-factor/email-code`, else a person with only email codes cannot confirm.

- **The QR code is only ever an `<img>`** of a `data:image/svg+xml` address (`qrCodeImageSource`), never markup: an SVG
  inserted as HTML runs its scripts. Anything not SVG is not shown; the secret is always there to type in.
- **Recovery codes are shown once**, with Copy and Download (.txt, built in the page) and Done disabled until "I have
  saved these codes". Turning on a second method answers no codes, and nothing is shown.
- **The last method in a workspace that requires one** cannot be turned off (the button is disabled and says why).

**The company panel's settings page.** `<WorkspaceTwoFactorSetting api={…} canChange={…} />` is a whole `Panel` for
the workspace rule (`GET` / `PUT /tenants/current/security`, relayed by the panel's BFF):

```tsx
<WorkspaceTwoFactorSetting
    api={{
        read: () => bff.get('/tenants/current/security'),
        update: (twoFactorRequired) => bff.put('/tenants/current/security', { twoFactorRequired }),
    }}
    canChange={principal.permissions.includes('tenant:update')}
/>
```

- **Turning it on or off asks first**, in a block under the rule that says what follows (members without a second
  step set one up at their next sign-in; turning it off turns nobody's methods off). Escape and Cancel close it.
- **Iveri's operator workspace is shown locked** (`isLocked`), with nothing to press. A change identity refuses with
  `two-factor-policy-locked` shows the same, worded (`workspaceTwoFactorRefusalOf`).
- **`canChange={false}`** shows the rule and who can change it, for somebody with `tenant:read` only.

The preview draws them at `?two-factor`, `?two-factor=unconfirmed`, `?two-factor=settings` and `?two-factor=workspace`
(`-locked`, `-refused`, `-read-only`) in all three languages (`pnpm preview`).

## Money and usage figures (0.29.0)

```text
formatMoney  fromMinorUnits  toMinorUnits  minorDigits
usageMeterTone  monthFigures  formatCount  formatUsageMonth  formatBytes
```

Every amount in the fleet is held in **minor units**, and `formatMoney` divides by the minor unit the currency
actually has, asked of `Intl`: the yen has none and the Kuwaiti dinar has three, so a fixed 100 is wrong both ways.
`toMinorUnits` reads a typed price as text, never through a float, and accepts a comma as the decimal separator.

The usage helpers are what a page showing a company's metered months needs: `monthFigures` gives every metric the page
knows a figure in the page's order (0 where billing has no row, unknown metrics skipped), and `usageMeterTone` is calm
until four fifths of a limit, a warning after, and critical at the limit only with `refusesOverLimit` — Baasi refuses
over a plan, Conduit does not. The metric and invoice-status tables stay in each app, because their words are that
app's.

## Dates and times (`/dates`)

Chrome has no Georgian data and answers `Intl` in American English (`Dec 22, 2026, 7:04 PM`), so an app writes dates, times
and "3 hours ago" through this entry, never through `Intl` directly:

```ts
import {
    formatDate,
    formatDateRange,
    formatList,
    formatNumber,
    formatRelativeTime,
    formatUnit,
} from '@iveri/react-kit/dates';

formatDate(order.createdAt, locale, { dateStyle: 'medium', timeStyle: 'short' }); // 22 დეკ. 2026, 19:04
formatDate('2027-01-08', locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }); // 8 იანვარი
formatRelativeTime(-3, 'hour', locale); // 3 საათის წინ
formatDateRange('2027-01-01', '2027-01-02', locale, { dateStyle: 'medium', timeZone: 'UTC' }); // 1–2 იან, 2027
formatUnit(1.5, 'kilometer', locale); // 1,5 კმ
formatNumber(0.125, locale, { style: 'percent', maximumFractionDigits: 1 }); // 12,5%
formatList(['ნინო', 'გიორგი', 'ანა'], locale); // ნინო, გიორგი და ანა
```

- `formatDate` takes the options of `Intl.DateTimeFormat`, so a call swaps in place. An option it has no Georgian for is a
  type error, and a `RangeError` in every language where the types were bypassed.
- **`hour12: false` becomes `hourCycle: 'h23'`**, which writes the same text. The helper takes one spelling of it.
- `formatDateRange` replaces `formatRange`, for whole days: `dateStyle: 'medium'`, or `day: 'numeric', month: 'short'`. One
  day reads as that day, so the caller needs no `if`.
- `formatUnit(value, unit, locale)` replaces `style: 'unit'`. The units are bytes to terabytes, milliseconds to days, metres,
  kilometres and kilograms, `short` (the default) or `long`. `formatNumber` replaces every other `Intl.NumberFormat`: decimals
  and percentages. Both take the fraction digits.
- `formatList(names, locale)` replaces `new Intl.ListFormat(locale, { type: 'conjunction' }).format(names)`.
- A time names its zone with `timeZoneName: 'short'` beside an hour and minutes (`07:05 GMT-5`). `formatZoneName(zone, locale)`
  is the zone alone: `Georgia Standard Time`, in Georgian too, where any other zone says its offset (`GMT+1`).
- Numbers inside a translated sentence (`#`, `{total, number}`) are Georgian on their own, through `LocaleProvider`.
- Georgian comes from the package's own table everywhere, so a page built by Node and opened in Chrome holds one text.
  Other languages are `Intl` unchanged.
- `formatRelativeTime` leaves the choice of unit to the app. `formatMoney` is the root's own function, exported here too.
  `formatCount`, `formatUsageMonth` and `formatBytes` in the root are Georgian in every browser as well.
- **Prerendered sites keep numbers and ratings in English**, as they do today: pass `'en'` there.
- A phone app can take it: it loads no package. It needs react-kit at this version (the apps are on `^0.33.0`, and moving
  changes nothing in `/realtime`), and a check on a device first: the entry reads the time zone's digits with
  `Intl.DateTimeFormat('en-US', …).formatToParts`, and for English and Russian it needs `Intl.RelativeTimeFormat`, which
  social-app's notes say Hermes lacks. An app that shows only dates needs the first alone.

## Finding a name in any letters (`/search`)

A page in Georgian is still typed on with an English or Russian keyboard. `findByName` compares what the letters sound
like, so "ხინკ", "хинк", "khink" and "xink" all find „ხინკალი“.

```ts
import { findByName, matchName } from '@iveri/react-kit/search';

const dishes = findByName(menu, typed, (dish) => Object.values(dish.name));
```

- Names with a word that starts so come first; the rest keep their order. An empty search answers everything.
- `matchName` says it for one thing: `'start'`, `'inside'` or `null`.
- ც, ჩ, წ and ჭ count as one letter, and so do კ, ქ and ყ, because Latin cannot tell them apart. A short search may show one or
  two too many. **It is for names in a list, not for long texts**, where it would find too much.
- It loads no package, so a phone app can take it.

## The keyboard's place

```tsx
useKeptFocus(); // once, at the root of the site

const { formRef, showFirst } = useFirstProblem();
// in the submit handler, together with the state change that shows what is wrong:
setProblems(found);
showFirst();
```

`useKeptFocus` gives the focus back when the page disabled or removed the control that had it. `useFirstProblem` takes the person
to the first field that was refused, and opens a closed `<details>` around it; put `formRef` on the form. A `Button` with `isLoading` keeps its focus by itself.

```tsx
import { PageTop } from '@iveri/react-kit/shell';

<BrowserRouter>
    <PageTop />
```

`PageTop` opens another page at its top. Without it a page whose data is known already begins where the last one was scrolled to.
Back, Forward, a filter in the address and a link to `#part` keep the reader's place.

## Session refresh

`createSessionRefresh` builds the one function an app refreshes its session through, and
`withTabLock` keeps two tabs from doing it at once. **Every API client in an app must share the
one function.** Identity treats a rotated refresh token presented again as a leak and revokes every
token the person holds, so a guard kept per client signs an operator out when a page calls two
services at the same moment.

```ts
const refreshSession = createSessionRefresh<AuthTokens>({
    withLock: withTabLock,
    readTokens: () => tokenStore.reload()?.tokens ?? null,
    exchange: (refreshToken) => identityClient.post('/auth/refresh', { refreshToken }, { anonymous: true }),
    saveTokens: (tokens) => tokenStore.setTokens(tokens),
});
```

`readTokens` must return what shared storage holds now rather than a copy from before the lock.

## Realtime refetch hints (0.31.0)

`@iveri/react-kit/realtime` opens a socket to `iveri-realtime` and subscribes to one room through a grant the
owning API issues. A hint names a resource and nothing else; the app decides which of its queries that makes stale
and refetches, and keeps its poll, because a dropped socket says so only on its next reconnect.

```ts
useEffect(() => {
    if (branchId === undefined || env.realtimeUrl === undefined) return undefined;

    const { close } = openRealtimeSubscription({
        url: env.realtimeUrl,
        readAccessToken: () => tokenStore.getAccessToken() ?? null,
        refreshSession,
        requestGrant: () => doorApi.realtimeGrant(branchId),
        onResourceUpdated: (message) => {
            if (message.resourceType === RealtimeResourceType.GYM_BRANCH && message.resourceId === branchId) {
                void queryClient.invalidateQueries({ queryKey: [DOOR_KEY] });
            }
        },
        onLiveChange: setIsLive,
    });
    return close;
}, [branchId, queryClient]);
```

- **`refreshSession` is the app's one function** from `createSessionRefresh`, given the token the gateway refused. The
  gateway authenticates once, at the handshake, and a refusal is final: without this a tab opened with an expired
  token connected, was refused and stayed silent while it was open. After three refusals in a row it gives up until
  the page reloads.
- **A grant is asked for on every `ready`**, because a reconnect has no rooms and a grant may have expired offline.
  A refused grant is swallowed: the poll is still running.
- **Nothing is reported after `close`**, so the effect's cleanup is the only teardown an app writes.
- `openRealtimeSocket` is the socket alone, for a screen that subscribes to several rooms itself.
- **`readAccessToken` may return a promise.** A phone app keeps its tokens behind an asynchronous store and refreshes
  first when it holds none usable; a read that rejects presents no token, and the gateway's refusal then refreshes.
- **A React Native app opens and closes it itself on `AppState`**: iOS suspends a backgrounded app's sockets without
  telling JavaScript, so the app closes the subscription on background and opens a new one on foreground.

An app's hook spec mocks `@iveri/react-kit/realtime` and passes `connect` through to a fake socket; mocking
`socket.io-client` does not reach a module inside `node_modules`.

## Verifying a release

`pnpm build` checks `styles/tokens.css` against `@iveri/tokens`, then `scripts/verify-package.mjs`
loads `dist/index.js` under **Node**, imported and required, rather than under a bundler; walks the root's module
graph and fails if it imports an optional peer at any depth; walks `/realtime`'s and fails if it reaches anything
but `@iveri/contracts` and `socket.io-client` (the peers are installed here, so loading alone cannot
show it); checks
each path in `exports` exists and is covered by `files`; resolves every font the theme imports;
and confirms the stylesheet the theme imports is published.

Two shipped defects had that shape and neither was visible to `tsc`: a directory import this
package could not load outside Vite, and a Tailwind 3 preset published with only an `import`
condition while Tailwind loaded it through `require`. The package now compiles under `nodenext`,
so the first is a compile error, and the second cannot recur because there is no preset.

## i18n

The runtime half of Iveri localization. The strings come from `iveri-localization-api`, but **not
at runtime**: a build-time script pulls one bundle per namespace per locale from a published
release and writes a catalogue into the repo, and this reads that. An app that fetched its own
labels would put a network call in front of first paint, make the localization service a hard
dependency of a panel that is otherwise happy while it is down, and render empty strings when it is
not.

```tsx
import { LocaleProvider, LocaleSelect, useTranslation } from '@iveri/react-kit';

import catalog from './i18n/catalog.json';

<LocaleProvider catalog={catalog} storageKey="unibox-web.locale">
    <App />
</LocaleProvider>;

const { t } = useTranslation();
t('nav.inbox');
t('inbox.unread', { count: 3 });
```

**A link that names a language.** The platform's emails link to `…?workspace=&token=&lang=ka|ru|en`, the language the email is
written in. A site that people open from them passes `readsLinkLocale`: such a link opens in that language over a remembered
one, keeps it as the chosen one, and `lang` leaves the address. A language the catalogue does not hold, or `lang` twice,
changes nothing. It is read in the first render, so a prerendered site does not take it: its HTML could not know. A site
whose language is in the path redirects the bare link itself, with `linkLocale(search, codes)` and `withoutLinkLocale(search)`.

Three behaviours worth knowing:

- **A missing key falls back to the source locale and is formatted _as_ the source locale.** The
  two differ exactly there, and formatting English text under Georgian plural rules takes branches
  the author never wrote — the same bug `iveri-localization-api` shipped once on its own side.
- **An undefined key renders as the key itself**, so a gap is visible on screen and greppable in
  the repo. An empty string renders a blank button that reads as a layout bug.
- **`useTranslation` throws outside a `LocaleProvider`** rather than degrading, because the
  degraded behaviour — every label rendering as its key — looks like a translation problem and is a
  wiring problem.

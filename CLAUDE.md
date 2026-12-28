# @iveri/react-kit — repo rules

## ⚠ It must not depend on `@iveri/contracts` (2026-10-24)

It did, at `^0.9.0`, as a plain **dependency** — and **never imported it anywhere**. The only
reference in the whole repository was its own `package.json`.

Two problems, and the second is the one that bit:

1. An unused dependency, which is its own small cost.
2. **Every consumer installed a second, stale copy of the fleet's contract catalogue underneath
   it.** `pnpm ls @iveri/contracts --depth 2` in `conduit-admin-web` showed `0.31.0` at the top
   level and `0.9.0` under the kit — twenty-two minors behind, in all six panels.

That is exactly the trap the workspace guide records for `@iveri/nest-sdk`, which fixed it at
0.14.0 by making contracts a **peer**. Here the right fix is narrower: remove it, because nothing
needs it. Should this package ever use a contract type, it goes in `peerDependencies` and the
consumer's own direct dependency satisfies it — never as a plain dependency.

**Check `pnpm ls @iveri/contracts --depth 2` in a consumer after any release here.** One copy at
the top level and nothing nested is correct.

## `/licence`: the one entry point that reads a contract type (2026-11-18)

`@iveri/react-kit/licence` carries `LicenceBadge`, `LicencePanel` and `licenceStanding`, for the ten product
backoffices: each shows a company's licence for its product in the companies list and on the company's page. **Nine
had written it nine times**, under five file names, and had drifted: some showed seats and some did not, none said a
licence was about to end. Billing's `LicenceStatus` decides the words, so this is where the rule above applies:
`@iveri/contracts` is a **peer**, optional, and only this entry point (and later `/realtime`) imports it —
`verify-package.mjs` walking `dist/index.js`'s imports keeps the root free of it. A consumer that imports `/licence`
already depends on contracts directly, which satisfies the peer; `pnpm ls @iveri/contracts --depth 2` must still show one copy.

- **Strings are `web-shell`'s `shell.licence.*`**, like the password-reset forms: ten backoffices saying the same five
  states in three languages is thirty chances to read differently.
- **"Ending" is the one thing it adds to billing's status**: a live licence within 30 days of its last day, the same
  window `iveri-backoffice-web` marks. Only a live licence is green; ending and ended are amber and told apart by their
  words; cancelled is grey, a decision rather than a failure. Days are UTC calendar days, formatted in UTC.
- **It only shows.** A licence is changed in `iveri-backoffice-web`; `LicencePanel`'s `actions` slot is where an app
  puts the link there.

## `/realtime`: one socket for the panels' refetch hints (2026-11-30)

`@iveri/react-kit/realtime` carries `openRealtimeSocket` and `openRealtimeSubscription`. gym-tenant-admin-web wrote the
socket and clinic-tenant-admin-web copied it byte for byte on 2026-11-27, spec and fake socket included: the
second-consumer rule. `socket.io-client` is an optional peer and `@iveri/contracts` stays one, both reached from this
entry point alone.

- **What moved is the transport, not the meaning.** The socket's refusal handling (refresh through the app's one
  `refreshSession`, reconnect, give up after three in a row) and the grant-on-every-`ready` subscribe. Which hint makes
  which query stale stays in each app's hook, beside the queries it names.
- **`requestGrant` takes `Pick<RealtimeSubscriptionGrantResponse, 'grant'>`**, so an app's grant call fits unchanged.
- **`verify-package.mjs` now walks the root's module graph** for optional peers. Its load check alone never proved the
  root free of `@iveri/contracts`, as this file used to claim: every optional peer is a dev dependency here, so a root
  that imported one loaded fine. Proven by appending the realtime export to `dist/index.js`: three failures.
- **The fake socket is `src/realtime/fake-socket.spec-support.ts`**, excluded from the build like the specs: it
  imports `vitest`. Apps keep their own copy for their hook specs.
- **An app's spec cannot mock `socket.io-client` through the kit**: Vitest leaves `node_modules` external, so the kit's
  import is not intercepted. Mock `@iveri/react-kit/realtime` and pass `connect`.

## `/realtime` is for phone apps too (2026-12-02)

delivery-app, gym-app, restaurant-app and taxi-app kept their own sockets because this package declared `react-dom` a
required peer. Nothing here imports `react-dom` (the root included), so it is an **optional** peer now, and
`verify-package.mjs` walks `/realtime`'s module graph and fails if it reaches anything but `@iveri/contracts` and
`socket.io-client`: React Native's Metro bundle is where a stray `react` or `react-dom` import would fail, and nothing
in this repo would otherwise show it. Proven by appending `import 'react'` to `dist/realtime/index.js`. **Should a root
component ever import `react-dom` (a portal), it becomes a required peer again**: the root walk refuses an optional one.

- **`readAccessToken` may return a promise.** gym-app reads its token from an asynchronous store and refreshes first on
  a cold start; three of the four apps had no refusal handling at all and simply went deaf on a stale token.
- **Metro resolves `{ types, default }`** like `@iveri/contracts`'s subpaths, which these apps already import.
- **What stays in each app** is the `AppState` handling: close the subscription on background, open a new one on
  foreground. It needs `react-native`, which this package must never import.

## `@iveri/tokens` is a **build-time** dependency since 0.9.0 (2026-11-06)

Until 0.8.0 it was a runtime dependency, because `tailwind-preset.cjs` required it when a
consumer's Tailwind config loaded. Tailwind 4 has no preset: the theme is CSS, and its values are
generated into `styles/tokens.css` by `scripts/build-theme.mjs`, committed, and published. Nothing
in the published package loads `@iveri/tokens` any more, so it is a **devDependency** — and no
consumer installs it through the kit.

**`pnpm build` fails when `styles/tokens.css` is not what the package generates**
(`build-theme.mjs --check`), and `design-foundation.spec.ts` runs the same check. A token added to
`@iveri/tokens` therefore reaches this repo only through `pnpm theme` and a commit, never by
somebody retyping a value.

### Generating it reverses a recorded decision, and the reason no longer holds

0.6–0.8 kept the stylesheet hand-written because "that file is mostly reasoning — `color-scheme`,
the font imports, the scrollbar, `::selection`, reduced motion — and a generator would have to
template all of it." True of one file. 0.9.0 splits it in two: `styles/theme.css` holds every
sentence and is hand-written; `styles/tokens.css` holds values only and is generated. There is
nothing left to template.

### Tailwind 4 changed defaults the panels depend on, and the theme puts three back

An uncoloured `border` is `currentColor` in Tailwind 4, which turns every input ink-dark; the
theme's base layer makes it `line`. A button loses the pointer cursor; the base layer restores
it. `rounded-sm` is 4px now; the kit's 2px is `rounded-xs`. **Do not run `@tailwindcss/upgrade`'s
shadow renames here** — `shadow-sm`…`xl` are the kit's own values, not Tailwind's scale.

These were found by diffing every element's computed style in the component gallery under
Tailwind 3 and Tailwind 4: after the three fixes, the only differences left are notation
(`color-mix()` computes to `oklab()`), the default border moving from Tailwind's gray-200 to our
near-identical `line`, and `divide-y` drawing each divider as a bottom border instead of a top one.

## `RouteMap` is its own entry point (2026-11-10)

`@iveri/react-kit/map`, for the same reason the SDK keeps `/storage` apart: `maplibre-gl` is an optional peer,
so the root barrel must never reach it, and `verify-package.mjs` proving `dist/index.js` loads is what would
catch one that did. The library and its stylesheet are imported when the component mounts, so an app pays for
the map only on the screens that have one.

The style URL is the caller's, and an app with none configured should not render this at all. Which provider
serves a deployment is a decision about cost and terms, not about this component.

## The two shells are their own entry point (2026-11-10)

`@iveri/react-kit/shell` carries `AdminShell` and `ProductShell`, apart from the root for the same reason as
`/map`: `react-router` is an optional peer, and `verify-package.mjs` proving `dist/index.js` loads is what would catch
the root reaching it. **All five admin panels had hand-built a sidebar and they had drifted**, which is the
second-consumer rule met five times over.

**A shell reads its own labels from the `web-shell` namespace**, unlike every root component, which takes translated
props. Eight labels through seven apps is fifty-six lines of plumbing that could only ever be wrong, and every app
using a shell already pulls that namespace. A missing key renders as the key, which is visible.

**Navy reaches an admin screen in exactly one place, the sidebar.** The working surface stays white, as the standard
asks; the frame is what makes a panel recognisable.

**The command palette needs no server.** It lists the panel's destinations and whatever `commands` the panel passes.
Searching a panel's _data_ is that panel's own screen.

## Charts have no library (2026-11-10)

`BarChart`, `Sparkline`, `Meter` and `StackedBar` are flexbox and one small SVG. A dashboard here plots one measure over
some days, and a charting package for that is a bundle, a licence and an upgrade. Each keeps its values reachable
without hovering, through a screen-reader table or a legend in words.

`BarChart` is **one Tab stop** and the arrow keys, Home and End walk its bars; a stop for each day was thirty of them
between a person and the next button. Whole values get an axis whose half is whole too (`axisTop`), since they count
people and orders; values with a fraction keep `niceMax`. `?chart` in the gallery draws a month, a nearly empty week and a
button whose label takes two lines.

## A phone's bar holds five, and More holds the rest (2026-11-12)

`ProductShell` drew every destination along the bottom, so six of `hr-web`'s cut Georgian labels to stubs at 375 wide.
Past five it keeps four and gathers the rest under **More**, a sheet above the bar that closes on Escape, on a tap
outside it and on going anywhere. Its open state is the page it was opened on rather than a flag an effect resets.
Labels take two lines instead of an ellipsis, and the tabs are top-aligned so a two-line label does not lift its icon.
`?shell` in the gallery draws the frame with the fleet's longest labels.

## A row of tabs that does not fit scrolls quietly (2026-11-12)

`Tabs` hides its scrollbar, fades whichever edge has more beyond it, and scrolls the selected tab into the row. Four
Georgian tabs overflow a phone, and a tab opened from a link was otherwise off the screen with only a grey scrollbar
saying anything was there. The row moves by `scrollLeft`, never `scrollIntoView`, which would scroll the page too.

## A phone's bar says a short word, and the laptop bar starts at `lg` (2026-11-12)

`ShellNavItem.shortLabel` is what the bottom bar shows where the label is longer than a fifth of a phone (67 pixels of
text at 375 wide): `განვითარება` measured 77 and broke into two lines that read as two words. The full label stays
everywhere else, More included. The laptop bar takes over at `lg` rather than `md`, because six Georgian labels at
800 wide pushed the whole page sideways; above `lg` the bar scrolls quietly rather than do that.

`Tabs` scrolls the selected tab into the row again whenever a tab changes size, because a tab grows when its font
arrives, after the first layout, and the row's own box does not change when it does.

## A long label wraps; nothing in a shell is cut with an ellipsis (2026-11-18)

Long Georgian and Russian navigation labels, product names and people's names were cut with `truncate` in
`AdminShell`'s sidebar, its header and the account button. A Georgian word cut short reads as a different word, so they
now wrap between words through `LONG_WORDS` (`component/long-words.ts`): `overflow-wrap: break-word` plus
`hyphens: auto`, so a single word wider than its line is hyphenated where the browser knows the language rather than
spilling out. Where height is fixed (the 64-pixel header, the account button, a phone tab) a label takes two lines and
carries its full text in `title`. The phone tabs used `overflow-wrap: anywhere`, which broke a word that fit; they take
`LONG_WORDS` too, and a label that needs more still wants a `shortLabel`. `?shell=admin` in the gallery draws the admin
frame with the fleet's longest labels, and a spec refuses `truncate` anywhere in the shell.

`PasswordResetRequestForm` says `shell.password-reset.request.intro-email-only` where the app passes `tenantSlug` and the
workspace field is hidden: the plain intro asked for a workspace the page did not show.

## Rows of buttons wrap at phone width (2026-11-18)

`PageHeader`'s and `Panel`'s actions and `SegmentedControl` were `shrink-0` rows that never wrapped: two Russian actions,
or four Russian segments with counts, were wider than a phone and pushed the whole page sideways (HR's people, attendance
and expenses pages at 375 wide). Each now takes `max-w-full` and `flex-wrap`, so it keeps its own line and wraps within
it. A segmented control wraps onto a second row rather than scrolling, so no option is out of sight.

## Money and usage formatting live here (2026-11-20)

`formatMoney`, `fromMinorUnits`, `toMinorUnits` and the usage-figure helpers (`src/format/`) were **copied byte for byte
into six tenant panels** and again into Conduit's two panels and Baasi's console, and `commerce-tenant-admin-web`'s copy
divided by 100 for every currency. They are in the root because they are plain `Intl` and read no contract:
`monthFigures` takes a structural `UsageMonthFigures`, so the root still loads without `@iveri/contracts`. The phone
apps keep their own copies, because this package peers on `react-dom`.

## Every dropdown draws the kit's arrow (2026-11-20)

The browser's own select arrow is a few pixels wide and sits against the right edge whatever padding the control has,
so every dropdown in every app looked wrong, and differently per platform. `styles/theme.css` ends with one
**unlayered** rule for `select:not([multiple], [size])`: `appearance: none`, a 16-pixel chevron in `--color-muted` placed
0.75rem from the edge, and 2.5rem of right padding. Unlayered beats every Tailwind layer, so a hand-written select's
`px-3` cannot put text under the arrow, and it reaches all 34 web apps through the theme rather than through
`SelectField`. Only the background longhands are set, so a control keeps its own background colour. The chevron's colour
is written into the data URI (a URI cannot read a custom property); `design-foundation.spec.ts` keeps it the token's.

## A map's controls speak the page's language (2026-11-21)

MapLibre names its canvas, its zoom buttons and its attribution toggle in English unless it is given a `locale`, so a
Russian or Georgian page announced "Map", "Zoom in" and "Toggle attribution" to a screen reader. `RouteMap` now reads
those names from `web-shell`'s `shell.map.*` (`map-control-labels.ts`), like the shells, so an app gets them by pulling
`web-shell` with no code. That means **`RouteMap` needs a `LocaleProvider` above it**, as the shells do. A key the
catalogue lacks is left out rather than rendered as itself: these are accessible names nobody sees, so a raw key would
only ever reach a screen reader, and MapLibre's English is the better fallback. MapLibre reads its labels only when the
map is created, so changing the language rebuilds the map.

## `StatusSteps` is a row only where it fits (2026-11-26)

Each step's label had an equal share of the row and is never broken inside a word, so at a phone's card width taxi's
"მოსვლა", delivery's "ჩაბარება", the shop's "დადასტურდა" and Russian "Прибытие" were wider than their share and ran
into the next label (measured in taxi-web at 375: up to 28 pixels over). Below a **32rem container** the steps now stand
in a column, mark beside label, with the connector running down; from 32rem they are the row they always were. A
container query, not a screen breakpoint, because one screen holds the steps both full width and in a narrow card.
restaurant-web drew its own vertical `OrderProgress` for the same collision and can come back to this. The gallery's
Progress section draws both forms with the fleet's longest labels.

**In a row the connector belongs to the step it leaves and runs from mark edge to mark edge** (2026-12-24). It belonged
to the next step and ran from centre to centre, so it was painted after the previous mark and struck through its number.

## The top bar's page name is never broken inside a word (2026-11-27, 0.30.2)

`AdminShell`'s top bar names the page beside the panel's own controls, which at 375 wide leaves about a hundred pixels:
restaurant's "შეტყობინებები" and "შეთავაზებები" were broken across two lines by `LONG_WORDS`, and Georgian has no
hyphenation dictionary, so they read as two words each. The page name now wraps only between words
(`overflow-wrap: normal`) and is **hidden while its longest word does not fit** (`invisible`, so it keeps its box and can
be measured; `aria-hidden` while hidden), reappearing when the bar widens. On a phone every panel page draws its own
heading just below, so nothing is lost. The sidebar and the account button keep `LONG_WORDS`: they have the room to wrap
a long name, and hiding a name there would hide where a person is. A check for this must compare a label's line count
with its word count; a word split across lines does not overflow.

**The section gives way first (0.30.3).** From `sm` the bar also names the page's section before a chevron, and at
1024 with the sidebar open the two shared about 170 pixels, so "შეტყობინებები" was still hidden. The section shrinks
before the page name (`shrink-[100]`), is set between words only too, and is hidden with its chevron once its longest
word no longer fits. The sidebar already marks the section from `lg` up, so the page's name is the one to keep.

## `/theme-check`: a class the theme does not define renders nothing (2026-11-28)

Tailwind 4 compiles a utility only when its value exists, and **drops an unknown one silently**. localization-backoffice-web's
errors rendered black because they were `text-danger` and `text-warning`; a sweep of all 35 web apps found the same in three
more (`text-primary`, `bg-danger/5`, `text-caution-ink`, `text-critical-ink`, `text-brass`, and a type size `text-h4`).
`findUnknownThemeClasses` is the check, in its own entry point because it is test tooling and no component reaches it. Every
app calls it from one spec over `import.meta.glob(…, { query: '?raw' })` (README), passing its `index.css` so its own
`@theme` names count. **The stylesheet is read with `readFileSync`**: Vitest returns any CSS import empty, `?raw` too, which
social-web's spec caught (its `shadow-soft` and `sun-soft` read as unknown). The names come from `src/theme-check/theme-names.ts`, **generated by `pnpm theme`** with
`tokens.css` (colours from `@iveri/tokens`, sizes and shadows read from `styles/theme.css`) and held to it by the same
`--check`, so a token added there is known here with no second edit.

- **It reads string literals, not the whole file**, through a small scanner that skips comments. A string of several
  tokens, or one written straight into `className=`, is a class list and every colour in it is checked. **A lone string
  elsewhere is checked only when it names something colour-like** (`danger`, `primary`, a Tailwind hue, or a theme colour
  with a suffix such as `caution-ink`), because `'to-write'` and `'text-after-quote'` are values in the code, and
  `from-`/`via-`/`to-` are also English.
- **`white`, `black`, `transparent` and `current` are accepted**: they are Tailwind's own and the kit's danger button is
  `bg-critical text-white`. There is no `*-ink` token for a filled status colour; white is that ink.
- **A class built at run time (`` `text-${tone}` ``) cannot be checked.** None exists in the fleet; keep it that way, with a
  table of whole class names, as `Badge` does.
- The spec compiles what it accepts and reports with Tailwind, so the list and Tailwind cannot disagree unnoticed, and
  runs the check over the kit's own components.

## `DeleteAccountForm`: identity's `DELETE /auth/me` for every self-registration site (2026-12-02)

Four websites (commerce, restaurant, gym, clinic) and later others offer "Delete my account" against the same identity
route, with the same three refusals, so the form is here beside the password-reset forms and in their style:
presentational, the app sends the request, strings in `web-shell` (`shell.delete-account.*`).

- **The app supplies `keptNotice`**, one sentence on what the business keeps. Identity erases the person; it does not
  delete a shop's orders or a clinic's records, and a form that only said "everything is deleted" would be untrue.
- **Closed by default.** The page shows one sentence and a button; the password is asked only once somebody chose to
  delete, and Cancel or Escape forgets it.
- **A wrong password keeps the form open**, field emptied and focused. Identity answers it with a 403, never a 401, so a
  client's refresh-and-sign-out never fires on it; `onDelete` must map it, not throw.
- **`not-self-registered` asks for no password again**: it is a staff or owner account, the company removes it, and a
  second try cannot change that.
- **No modal.** The kit has no dialog primitive, and an inline block on an account page is reachable at 375 px with
  nothing to trap focus. Not in the gallery, like the reset forms: it renders only inside a `LocaleProvider`.

## A refused sign-in is mapped here, not rendered from identity's English (2026-12-14)

The kit has no sign-in form (each app wires its own to its BFF), so the shared layer is a function and a screen:
`signInRefusalOf` turns any app client's error into a `SignInRefusal` with a `web-shell` sentence, and
`SessionUnavailable` replaces the sign-in page when "who is signed in" failed for want of identity. The reasons are
`IdentityRefusal` values written out, like `deleteAccountOutcomeOf`, so the root still imports no contract.

- **A bare 401 is wrong credentials**: an identity older than the reasons answers every wrong combination with one, and
  on a sign-in route nothing else answers 401.
- **A 403 without a named reason is left to the app**: the BFF's CSRF guard answers 403 too, and calling that "your
  account is suspended" would be a lie.
- **An app still adds one line to its sign-in catch and one branch to its session provider.** Each app's client and
  provider are its own; nothing here can reach into them.

## Two-step verification lives here, presentational (2026-12-14)

`src/two-factor/`: the sign-in second step (`TwoFactorSignInStep`, `useSignInStep`, `TwoFactorChallengeForm`), the setup a
workspace requires before its app opens (`TwoFactorEnrollment`) and the account page's `TwoFactorSettings`, for every web
client behind a `@iveri/nest-sdk/bff` BFF. Each takes the app's calls as functions and words what they throw.

- **Structural types, no contract import.** `TwoFactorChallenge` and friends mirror `@iveri/contracts/identity` 0.196 field
  for field; identity's `details.reason` values are written out in `two-factor-refusal.ts`, as `sign-in-refusal.ts` does.
  A reason identity adds is a line there and a string in `web-shell`.
- **The server's QR SVG is never `dangerouslySetInnerHTML`.** `qrCodeImageSource` makes it an image address, and refuses
  anything that does not start as an SVG document. A spec asserts no `<svg>` from the server reaches the DOM.
- **A bare 401 is not a wrong code.** Identity names `two-factor-code-incorrect`; a 401 without it is the BFF saying the
  pending sign-in or the session is gone.
- **Recovery codes appear only when the answer carries them** (identity sends them only with the first method), and the
  screen that shows them cannot be left before "I have saved these codes".
- **The code field is read-only while a code is checked, never disabled** (walked 2026-12-14): a disabled field drops
  focus and the kit's refocus after a wrong code landed on a field still disabled, so the person had to click back in.
- **Six-digit codes go at the sixth digit.** A recovery code waits for the submit, since its length is not fixed.
- **`src/**/*.spec-support.tsx` is excluded from the build** beside `.spec-support.ts`: the two-factor specs share a
  `LocaleProvider` wrapper that renders JSX.
- The preview's `two-factor-catalog.json` is a copy of the seeded `shell.two-factor.*` strings, for looking at the screens
  without the localization service; it is not what an app reads.

## The workspace rule, email codes at setup, and the phone menus (2026-12-16)

`WorkspaceTwoFactorSetting` is the "require two-step verification for everyone" switch every company panel puts on its
settings page, so nine panels say it one way. Presentational like `TwoFactorSettings`: `api.read` / `api.update` are
the panel BFF's relays of identity's `GET` / `PUT /tenants/current/security`, `canChange` is the panel's own reading of
`tenant:update`. Strings are `web-shell`'s `shell.workspace-two-factor.*` (web-shell@v9).

- **An inline confirmation, not a modal**, as `DeleteAccountForm`: the kit has no dialog primitive. It says what
  follows before anything is sent, because turning the rule on puts every member without a method through setup and
  ends password-only sessions within one access-token lifetime. The confirm button takes focus; Escape and Cancel give
  it back to the button that opened it.
- **Locked shows, never offers.** `isLocked` (Iveri's operator workspace) hides the button. A 409
  `two-factor-policy-locked` (`workspaceTwoFactorRefusalOf`, in `workspace-two-factor.ts` with the shapes) turns the
  panel locked and words the refusal in place of the locked note, with `role="alert"`.
- **A 403 without a reason is not worded as "not allowed"**: the BFF's CSRF guard answers 403 too, as `sign-in-refusal`
  already records. It is "could not be changed".

**Forced setup offers email codes** where identity does: `enrollmentStatus` and `enableEnrollmentEmail` on
`TwoFactorSignInApi` (both optional, so the 13 backoffices on 0.36 keep working) read `email.available`, which is
identity's `emailVerifiedAt !== null`, the same rule its `enableEmail` enforces (400 `two-factor-email-unavailable`).
An unconfirmed address, a status that cannot be read or that refusal falls back to the authenticator alone, never to
a closed door. Email codes end the enrollment with no session (identity spends the token), so that path ends with the
recovery codes and "Sign in again".

**Both shells close their phone navigation past `lg`** (`useCloseOnWideScreen`, `(min-width: 64rem)`, the shells'
own breakpoint): `AdminShell`'s drawer and `ProductShell`'s More were state that survived a resize to a laptop and
came back on the way down. `AdminShell`'s drawer also closes on Escape and gives focus back to the menu button; the
command palette's Escape is `preventDefault`ed so it closes only itself. `match-media.spec-support.ts` is the fake
`matchMedia` the shell specs move.

`Button` takes a `ref` (React 19's ref prop), for moving focus back to it.

## Email codes are never offered for an unconfirmed address (2026-12-17)

`TwoFactorSettings` drew a disabled "Turn on" beside "Confirm your email address first", and walkers in four products
read it as an offer that identity then refused (`two-factor-email-unavailable`: email codes need
`emailVerifiedAt`, which `status.email.available` mirrors). While the address is unconfirmed the email row now has
**no Turn on at all**: the badge says Off and the line says the address comes first.

- **`onResendEmailConfirmation`** (optional prop, so apps on 0.37 compile unchanged) puts "Send the confirmation link
  again" in its place: the app's BFF relay of identity's `POST /auth/me/email-confirmation`. The button rests for a
  minute after a send, and the line under it never claims a _new_ link went out, because identity sends at most one a
  minute and answers 204 either way. A 429 or an unreachable service has its own sentence, anything else
  `…email.resend-failed`.
- **The panel reads the status again on window focus and `visibilitychange`**, only while it waits on a confirmation:
  the link is opened in a mail tab or another app, and coming back should offer email codes without a reload.
- **A refused `email-on` with `two-factor-email-unavailable` goes back to the overview and re-reads**, rather than
  saying "use another way" above a password field: the status the panel had was stale.
- **The required setup at sign-in was already right**: `TwoFactorEnrollment` offers the app alone with a line when the
  address is unconfirmed, and has no session to resend a link with.
- Strings: `shell.two-factor.settings.email.resend`, `.resent`, `.resend-failed` (web-shell@v10); the preview's
  `?two-factor=settings-unconfirmed` draws it, and "confirms" the address once the link is resent (focus the page again
  to see email codes offered).

The guide's other kit items from 2026-12-15/16 (the phone drawer on Escape, phone menus surviving a resize) were fixed
in 0.37 and checked again in the gallery. The on/off badge that broke inside its word at 375 was the phone apps' own
React Native `Badge`; the kit's `Badge` is `whitespace-nowrap`.

## Nothing scrolls sideways: a table changes shape, tabs and the bar have More (2026-12-17)

Roma approved the design on 2026-12-17 (option A for tables). Menus and tables scrolled sideways in the products; now
nothing in the shell, a `Table` or `Tabs` does. **This supersedes "A row of tabs that does not fit scrolls quietly"
(2026-11-12) and the laptop bar "scrolls quietly" (2026-11-12) above**, and removes the theme's
`main section > div { overflow-x: auto }`.

- **The row of More (`priority-overflow.ts`, `use-priority-row.ts`, `MoreMenu.tsx`).** The entries that fit stay in
  order; the rest go under More at the end. The active entry (current page, selected tab) never goes under More: it
  takes the place of the last ones that fit. Widths come from an invisible `aria-hidden` `inert` copy of every entry and
  of More, because an entry under More has no width of its own; a `ResizeObserver` on the row and the copy lays it out
  again on a resize or a late font, before paint. More dots when something under it has a badge.
- **`MoreMenu` is a disclosure of links in the bar** (a screen reader browses ordinary links in the `nav`) **and a
  `role="menu"` in `Tabs`.** Enter, Space or Down opens it at the first entry, Up at the last; Up, Down, Home and End
  move; Escape closes and gives focus back; Tab out or a click outside closes it.
- **`Tabs`**: More sits beside the `tablist`, not in it (a tablist holds tabs). One tab stop for the row (the selected
  tab); the arrows, Home and End move focus through the tabs and More without selecting (activation stays with Enter or
  Space, since a page's `onChange` may load). A tab picked under More takes a place in the row and focus follows it.
- **`Table` (`table-layout.ts`, `table-cells.ts`)**: after each render and on any size change it measures the table at
  `width: 1px` (a table is never narrower than its content allows, so that reads its minimum) with `data-table-layout`
  borrowed as `table`, then `compact`, and picks the fullest shape that fits; 16 pixels of hysteresis stop a table at
  the edge flipping as a scrollbar comes and goes. Text wraps between words; `isNumeric` cells do not wrap; a long id or
  URL forces a narrower shape rather than breaking in a table, and breaks anywhere in a card.
- **The shapes are CSS in `styles/theme.css`, unlayered and scoped to `.iveri-table[data-table-layout=…]`**, so a
  cell's own utilities cannot pull a card back into columns, and a table that fits is the markup it always was. Every
  part carries its table role explicitly, because a browser drops table semantics once the parts are `display: block`.
  A card's column name is `::before { content: attr(data-label) / '' }`: drawn, not read, since the header (kept for
  screen readers) already names the cell. Checked in the accessibility tree: a card's cell is named by its value only.
- **Cells are labelled from the DOM**: `data-label` (the header's text minus `sr-only` text, so an actions column has
  none and its cell sits at the card's end) and `data-priority` are written by the table and by each `TableCell`'s own
  layout effect, which React does not manage. The details line repeats a low-priority cell's `children`, so those cells
  must be `TableCell`s directly in the row; the details container has `contain: inline-size` so opening it never widens
  the table.
- **The toggle cell is always rendered when a column is low priority, and hidden by CSS outside `compact`**, so
  measuring `compact` includes its width. It stops the row's `onClick`.
- **`overflow-x: clip` on the wrapper, not `auto`**: not a scroll container, so `TableHead`'s sticky header sticks to
  the page now. Before hydration (a prerendered page) a too-wide table is clipped for a moment rather than scrolling.
- **Root components still need no `LocaleProvider`**: `Tabs` and `Table` read `shell.more` and `shell.table.*` from
  the context when there is one and fall back to English. Strings in `web-shell@v11`.
- Specs fake layout with `layout.spec-support.ts` (`getBoundingClientRect` and `clientWidth`), since jsdom lays out
  nothing and every width reads 0 ("everything fits"). The gallery's `?layout&lang=ka` was walked at 375, 768, 1024 and
  1280 in en, ru and ka: `scrollWidth` equals `clientWidth` for the page, the bar, the tabs and the table at each.
- **Seven hand-written `<table>`s leaned on the removed theme rule** (hr-tenant-admin-web 3, gym-tenant-admin-web 1,
  gym-web 1, chat-docs-web 2); they move to the kit's `Table` in the roll-out round.

## The phone bar's More is a dialog the keyboard can use (2026-12-18)

Enter on the phone bar's More opened the sheet and left focus on the button, so a keyboard user could not reach a place
in it (found in the 0.39 walks). The sheet now runs on **`useMoreMenu` (`component/use-more-menu.ts`)**, the keys
`MoreMenu` already had, pulled out so the bar, `Tabs` and the sheet share one implementation.

- **`kind: 'popup'`** (the laptop bar and `Tabs`, unchanged): a pointer opens it with focus left on the button, Tab out
  closes it.
- **`kind: 'dialog'`** (the phone sheet): `role="dialog"`, `aria-modal`, named More, the button `aria-haspopup="dialog"`.
  It opens with focus on its first place however it was opened (a tap draws no ring, since `:focus-visible` follows the
  pointer), Tab and Shift+Tab go round inside it, Escape closes it from anywhere and gives focus back to More. Enter, Space
  and Down open it at the first place, Up at the last; Up, Down, Home and End move. Choosing a place closes it; focus
  then goes where the app's navigation puts it, as with the laptop bar.
- **`scope`** keeps the old rule that the sheet is open only on the page it was opened on, without an effect.
- **`FOCUS_RING_INSET`**: More's lists are `overflow-hidden` for their rounded corners, which clipped `FOCUS_RING`'s outer
  ring away, so a focused entry looked like any other, in the laptop bar's and `Tabs`' More too. Their entries draw the
  ring inside.
- Walked in the gallery's `?layout` at 375 in ka and ru with real key presses, and the laptop bar at 1024.

## `AdminShell`'s phone drawer is a dialog, and out of reach while closed (2026-12-19)

Closed on a phone, the drawer only slid off screen: Tab walked every sidebar link (at x = −288) before reaching the menu
button, and a screen reader read them. Opening it left focus on the menu button. It now runs on **`useMoreMenu` with
`kind: 'dialog'`**, as the phone bar's More does, rather than a second focus trap.

- **Closed below `lg`: `inert` and `aria-hidden`**, plus `max-lg:invisible` once it has slid away (visibility joins the
  transition only when closing, so on opening it is drawn at once and focus can land). Whether the window is past `lg`
  is `useIsWideScreen` (`use-close-on-wide-screen.ts`, `useSyncExternalStore` over the same `(min-width: 64rem)`); with
  no `matchMedia` it answers wide, so nothing is hidden. The laptop sidebar is never inert and never a dialog.
- **Open below `lg`: `role="dialog"`, `aria-modal`, named by `shell.menu`**; the menu button has `aria-haspopup="dialog"`
  and `aria-controls`. Focus goes to its first entry (the home link, which now draws the gold ring), Tab and Shift+Tab go
  round inside, the arrows, Home and End move, Escape closes it from anywhere and gives focus back to the menu button.
  A press on the overlay does the same; choosing a place closes it and leaves focus to the app's navigation.
- **`useMoreMenu` skips an entry that is not drawn** (`checkVisibility()`, where the browser has it): the drawer's
  collapse button is `hidden lg:flex`, and a Tab wrapping onto it left focus where it was.
- **The resize defect was the browser pane, not the kit.** 0.37's `useCloseOnWideScreen` already closes the drawer past
  `lg`; a hidden Browser pane runs no rendering frames, and `matchMedia` change events and CSS transitions only fire in a
  frame, so the drawer looked stuck at 1280 until one ran. After one `requestAnimationFrame` it closes, the overlay goes
  and the sidebar is in place. There is no scroll lock to clear: the shell sets none.
- **jsdom and user-event ignore `inert`**, so the specs read the tab order with inert subtrees left out, as a browser
  does. Walked in the gallery's `?shell=admin` at 375 and 1280 with real key presses and a live resize.

## Signing out ends the session first, and never looks finished when it is not (2026-12-22)

All 38 web apps cleared themselves and then ran `authApi.logout().catch(() => undefined)`: a failed request showed the
sign-in page over a live cookie session, and a reload signed the next person at that computer in. `src/sign-out/` is the
one implementation: `useSignOut` in each app's session provider, `SignOutBoundary` round its children.

- **What the BFF's answer means** (`@iveri/nest-sdk/bff`, pinned by its specs): 204 with the record removed and the cookie
  cleared, also when identity is down and when there was no session. With Redis down it is a 503 that still clears the
  cookie, so the next try is a 204. Only "no answer" leaves the session alive. A 401 counts as signed out.
- **Tries**: three, after 0.5 and 1.5 s, for no answer and 5xx; another 4xx is not repeated. Ten seconds in all, because
  the BFF waits five for identity. An answer after that is still believed (`onLateEnd`), since the cookie really went.
- **One dialog, not one per button.** Apps sign out from the menu, a staff or licence gate, a no-access page and an account
  page; a modal at the provider covers them all, so nothing can be pressed twice. It appears after 0.4 s, or on a failure.
- **`isSignedIn` turning false ends the run** and stops its retries: another tab signed out or a request answered 401, and a
  late retry would end the session of whoever signs in next.
- **`signOut()` settles once the person is done**, `true` or `false`: a caller that navigates afterwards checks it.
- **The browser's own `<dialog>`**, so it is above an app's own modals and gives focus back. Closed in a layout effect's
  cleanup, before React removes it, or focus is lost. Chrome lets a second Escape close it while it works; the page is then
  usable with the menu's button busy, and a failure opens it again. jsdom has no `showModal`: it gets the `open` attribute.
- The menu's button is `aria-disabled`, not `disabled`, which would drop focus. Strings: `shell.sign-out.*` in `web-shell`.
  Walked in the gallery's `?sign-out` in ka at 375 and ru at 1280 with a server that fails, hangs and works.

## `/dates`: Georgian is always the package's own (2026-12-22)

Chrome ships no `ka` data for dates, relative time or numbers (checked in the installed Chrome 159 with a clean profile), so
every Georgian reader saw `Dec 22, 2026, 7:04 PM`. `@iveri/react-kit/dates` writes them; the usage is in the README.

- **There is no check for what the runtime has, on purpose.** Node has the data and Chrome does not, so with a check a
  prerendered page would be built with one text and hydrated with another. One path cannot disagree with itself; a spec
  proves no `Intl` constructor is ever asked for `ka`.
- **`date-shapes.ts` is the one list of what can be written.** The option types are derived from it, the runtime check reads
  it, and `dates.spec.ts` walks every combination in it against Node's CLDR, in four zones. To support another shape, add
  a row and run the spec: it says what CLDR writes. The rows left out are those CLDR glues together or punctuates by
  accident, which it does more often than one would guess.
- **A Node upgrade can fail that spec**, when CLDR changes a Georgian word. Change the table.
- **An unsupported option throws in English too**, so the test an app already has finds it.
- **`formatMoney` is one function**, in the root and in `/dates`; the root's `formatCount`, `formatUsageMonth` and `formatBytes`
  go through the same table. Under Node their Georgian text is what it was, so no consumer's spec changes.
- **Ranges, numbers, units and zone names came a day later**, each because clients call `Intl` for it. A range copies CLDR down
  to its stray zeros (`01 დეკ. 2026 – 3 იან. 2027`), so Node and Chrome agree. A range of long months is left out, because
  CLDR punctuates it by accident. Only Georgia's own zone has a name in Georgian: the other four hundred say their offset.
- **`formatList` joins names** (2026-12-24): Chrome wrote Georgian names with the English "and". Only "and", since nothing in
  the fleet joins with "or".
- **`LocaleProvider`'s sentences go through the same table**, by the `formatters` of `intl-messageformat` and for `ka` alone.
  Chrome does have Georgian plural rules, so only the digits were wrong. Checked with every sentence of the 51 clients'
  catalogues that holds a number: under Node none changes, and in Chrome only Georgian ones do.
- `verify-package.mjs` fails if `/dates` reaches any package. The list of clients still to move is
  `iveri-infra/docs/georgian-dates-rollout.md`.

## `/search`: a name in any letters (2026-12-25)

Written for the restaurant's panel; the restaurant's site was the second to need it. The table maps three alphabets to one set of sounds
and is for comparing only, never for showing. `verify-package.mjs` fails if it reaches any package. It is not a transliteration: what
Latin cannot tell apart is one sound on purpose, so do not "correct" ჭ to another letter than ჩ.

## `PageErrorBoundary`: a page that fails says so, and the menu stays (2026-12-24)

No web client had one, so a drawing fault left a blank window. It is in `/shell` because it reads the router. The usage is
in the README; its strings are `web-shell`'s `shell.page-error.*`.

- **Try again reloads the window.** A page may fail because a release replaced the scripts this tab knows, and React
  remembers a script it could not load, so drawing the page again would fail in the same way for ever.
- **It recovers on a new path or query, not on every navigation.** A page that rewrites its own address and then fails
  would otherwise be drawn, fail and be drawn again without end.
- **`onError` runs in a microtask**, so a reporter that throws cannot take the error page down with it.
- **The technical message is never on the screen.** React writes it to the console, and `onError` gets it.
- It replaces conduit-tenant-admin-web's own `PageBoundary`, whose `Suspense` stays in the app, inside this one.

## `Dialog`, `ConfirmDialog` and `SkeletonRows` (2026-12-24)

Nine panels had a dialog of their own, in four forms, and shared their faults: on a phone a long form scrolled its title
and its buttons away, the page behind stayed open to a screen reader, in three of them one Escape closed two dialogs, and a
press beside the dialog threw away what was typed. **This is the dialog primitive the sections above say the kit lacks**;
their inline confirmations stay as they are. Nothing that existed changes its look, and an app moves when it chooses to.

- **The browser's own `<dialog>`, never a portal**: the root must not reach `react-dom` (see `/realtime` above).
- **It is opened first and its children are drawn after**, before the first paint: React focuses an `autoFocus` field as
  it is mounted, which does nothing inside a closed dialog. With none, focus is on the dialog, not on its close button.
- **`cancel` bubbles**: a file picker closed without a file sends one from its input, so only the dialog's own closes it.
- **A press outside has to begin and end outside**, or selecting text and letting go beside the dialog would close it. The
  second press of a double one counts neither there nor on `ConfirmDialog`'s action (the queue's panel met that).
- **`onClose` also answers the browser's `close`**, since Chrome lets a second Escape close a dialog that refused the first.
  Strict mode closes and opens it again, so a `close` that finds it open is ignored.
- **It keeps its clicks, keys and submits to itself**: React passes them up to a table row that was pressed to open it.
- `open-modal.ts` is shared with `SignOutBoundary`; jsdom has no `showModal`. The page behind is held still by one rule in
  `styles/theme.css`, on `dialog.iveri-dialog[open]`.
- **`SkeletonRows` follows its container, not the screen**, like `StatusSteps`: columns from 32rem, below it a name and a
  line. Most lists showed one spinner in an empty card, which then jumped to its full height.
- Walked in Chrome with real keys at 375, 667 × 375 and 1280 in ka, and at 375 in ru.

## The keyboard, a screen reader, and `pnpm test:a11y` (2026-12-24)

Nobody had checked either. `a11y/` does it in the installed Chrome over the preview, in CI too; the README says what each
spec covers. It is not part of `pnpm test`: jsdom lays nothing out, and focus that nobody can see looks fine to it.

- **A mark is compared as a picture, not as styles.** `SegmentedControl` put its ring's class names together at run time, so
  Tailwind never compiled them, and a ring that a rounded list cuts off is there in the styles too.
- **All text reads at 4.5 : 1 or more, and the check knows no exceptions.** The first run found `text-faint` at 3.1 and a
  section's name in the navy sidebar at 4.1; both were made stronger the same day (`#666E84` in `@iveri/tokens`, white at 55 %).
- **The account button opens a disclosure, not a `menu`**: it holds a dropdown. Its name is its text, so that somebody who
  says a person's name to press it is understood, and `getByRole('button', { name: 'Account' })` no longer finds it.
- **The command palette is a `combobox` with a `listbox`**, its rows `option`s and not buttons. Focus never leaves the input.
- **`TableRow` with `onClick` takes focus**, unless its primary cell holds a link. A telephone number in another cell is not
  a way to open the row, so only the primary cell counts.
- **`scroll-padding` in `theme.css`** keeps a control reached with Tab out from under the top bar and a phone's tabs.

**The sidebar has a transition only while somebody folds it** (`use-folding.ts`). With one that was always there, a window
crossing 1024 pixels put the menu in place at once and gave the page its room over a fifth of a second, so the menu lay over
the page. The first paint never moved. The phone drawer does not slide and did not before: Tailwind 4 moves it with the
`translate` property and the class animated `transform`.

**Reduced motion is `transition: none`, not a duration of 0.01 ms.** `transition-property` is `all` where nothing says
otherwise, so that duration gave every element on the page a transition, and a `Table` that measured itself was painted
once in the shape it had only tried.

Not checked: a real screen reader, a real phone, Safari and Firefox.

## The tab's title takes a key, never a text (2026-12-24)

`src/page-title/`. 34 sites never changed `document.title`. The obvious piece reads the page's `h1`, and **must not exist**:
many detail pages are headed by a client's, an employee's or a patient's name, and a title outlives the page in the browser's
history. So `usePageTitle` takes `headingKey` and passes `t` no values, and there is no way in for a finished text.

- **The frames give the default** (`useTitlePlace`, not exported): the navigation's label, which is the product's own word. An
  app that ever puts a person's or a customer's name in its navigation must not wrap itself in `PageTitleProvider`.
- **Nothing happens without the provider**, so that an app with a title of its own (Unibox's and the queue's counts) is not
  overwritten by an upgrade.
- **The inner of two pages wins by an order taken while drawing.** Effects run child first, so the last to speak is the outer
  one on the first paint and the inner one later.
- React 19's own `<title>` was not used: React leaves it undefined which one counts when there are several, and `index.html`
  always holds one.

## A control that works or goes away keeps the keyboard's place (2026-12-27)

A browser takes the focus off a control that becomes `disabled` or leaves the page, and never gives it back: the next Tab
starts at the top and a screen reader falls silent. jsdom does so only for a removed one, so `a11y/keyboard.spec.ts` holds this.

- **`Button` with `isLoading` is `aria-disabled` and `aria-busy`, never `disabled`**, and swallows a press and a form's Enter.
  `disabled` is only for `disabled`. An app's spec asks a loading button for `aria-disabled`.
- **`useFirstProblem`** goes to the first refused field and opens a closed `<details>` around it (jsdom shows it open, so only the
  browser check sees that), **`useKeptFocus`** (once, at the root of a site) to what took the place
  of a control the page itself disabled or removed. `useKeptFocus` never picks a text field: a phone would open its keyboard.
  A page's heading that is replaced after loading gives the focus to the new heading, not to the link above it.
- **An Enter still held when a window opens or closes** counts as one press (`open-modal.ts`): its repeats would answer the question
  that has just opened. A window of the kit opens and closes only through `openModal` and `closeModal`.
- **`PageTop`** (`/shell`, once inside the router) opens another page at its top; the router alone does not. Not built into the two
  shells on purpose: a site that keeps a list beside its detail page must be able to leave it out.
- **`ignoreHeldEnter` (`held-enter.ts`) belongs before every focus the kit moves after a press** (`useKeptFocus`, `InlineConfirm`,
  `useOpenedForm`, the windows, the search box). It only prevents the default, so a `keydown` handler of ours asks `event.repeat`.
- **`PageTop movesFocus`** goes to the heading in a microtask after the effects, because a menu that closes gives the focus back to
  its button in one of them. It leaves the focus alone inside `<main>`, in a dialog and on a field. Both it and `useKeptFocus` go
  through `focus-heading.ts`, so whichever comes first the other finds its work done.
- **Only what is drawn is a place.** A row hidden by a class together with its list is still `document.activeElement` until the
  browser draws next, and a hidden `<h1>` takes no focus. `isDrawn` asks `checkVisibility`, which jsdom does not have: there
  everything counts as drawn, unless a spec says otherwise. The inbox in `?pages` is the browser's check.
- **`ButtonLink` is in `/shell`**, since the root must not reach `react-router`; `button-class.ts` is the look it shares with `Button`.
- **The phone's tabs are equal from 375 up.** Below that their basis is `min-content`, so a long word takes room from a short one;
  `hyphens-manual` there, because a place to hyphenate counts as a place to break in `min-content`.
- **A row's details button is described by the row's `isPrimary` cell**, since all of them have one name. A row whose primary
  cell holds a link or a button is no Tab stop itself.

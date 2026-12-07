# Contributing to WCAG Lens

Contributions are welcome. This guide covers the commands, conventions and tests. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) gives a tour of the code, and [docs/DESIGN-PRINCIPLES.md](docs/DESIGN-PRINCIPLES.md) lists the principles (R1 to R9) that every change must keep.

## Commands

```bash
npm install
npm run dev        # vite build --watch; reload the extension in chrome://extensions after changes
npm test           # unit and component tests (Vitest)
npm run typecheck  # tsc --noEmit
npm run lint       # oxlint --deny-warnings
npm run check      # typecheck + lint + tests
npm run test:e2e   # build, then Playwright tests in real Chromium (first time: npx playwright install chromium)
npm run build      # typecheck + production build into dist/
npm run zip        # dist/ → wcag-lens.zip, reproducibly, and prints its SHA-256
npm run screenshots # build, then regenerate docs/images/scan.png and fix.png (1280 × 800)
```

`npm run zip` runs a shell script, so on Windows run it from Git Bash or WSL. Every other command works in any shell.

To try a build: open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select `dist/`.

Toolchain: TypeScript 7, Vite 8, Vitest 5, React 19, axe-core 4, Node 22 in CI. Linting uses oxlint rather than ESLint, because typescript-eslint does not support TypeScript 7 yet.

## Conventions

- **Strict TypeScript**, no `any`.
- **Layers:** `chrome.*` is only called in `src/platform/` and `src/background/`, and `src/core/` stays free of browser APIs and React. The linter enforces this (see [Architecture](docs/ARCHITECTURE.md#layers)). Use the `@/` alias across layers and relative imports within a feature.
- **UI code:** new UI goes in a feature folder. State and side effects go in a hook next to the component, not in the component.
- **Accessibility (R6):** every new control must be keyboard-operable, labelled, and announced through the existing `role="status"` live region (`useAnnounce()`) where relevant. Add a component test that queries by role and accessible name. If a change adds a new panel state, add that state to the axe audit in `src/sidepanel/App.test.tsx`.
- **Permissions (R4):** any new permission needs a reason in [PRIVACY.md](PRIVACY.md) and a README update. Prefer optional permissions. A contract test checks that PRIVACY.md and the manifest agree.
- **Versions:** bump the version in both `package.json` and `public/manifest.json`. A contract test checks they match.
- **Tests:** add unit tests next to the module for logic in `src/core/` and `src/ai/`. Redaction changes always need tests.
- **No analytics, telemetry or remote code.**
- **AI output** is always labelled with its source, with a note to check it before use.
- **Writing:** user-facing text is in British English, in plain language and short sentences.

## Tests

### Unit and component tests

Tests sit next to the module they test (`*.test.ts`, `*.test.tsx`).

- `src/core/` and `src/ai/` have plain unit tests.
- Components are tested with React Testing Library through `renderPanel()` in `src/test/render.tsx`, which wraps them in the real providers.
- `src/platform/__mocks__/` holds in-memory fakes of the Chrome adapters. A test calls `vi.mock('@/platform/tabs')` (and so on) to use them, and imports extras such as `emitActiveTabChange()` or `seedStorage()` from `@/platform/__mocks__/…`.
- Text is often shown next to a control and also announced. Text queries ignore `[aria-live]` (see `src/test/setup.ts`), so assert announcements with `liveRegion()`.
- `App.test.tsx` runs axe on the rendered panel in each panel state (R6). jsdom has no layout, so colour contrast is checked in the end-to-end tests instead.
- `tests/contracts/` holds repo-wide checks: versions match, no host access at install, a strict Content Security Policy, and every permission explained in PRIVACY.md.

### End-to-end tests

`tests/e2e/` runs the built extension in real Chromium with Playwright. Playwright cannot click the toolbar icon or open the real side panel, so `tests/e2e/extension.ts`:

1. launches a persistent context with `channel: 'chromium'` (the full browser; the headless shell cannot load extensions) and `--load-extension=<dist>`;
2. reads the extension ID from the service worker URL;
3. serves the test page at `https://wcag-lens.test/` with `context.route`, so no server is needed;
4. opens `chrome-extension://<id>/sidepanel.html` in a second tab;
5. patches `chrome.tabs.query` in the panel, so the "active tab" is the test page.

Choose the variant with `test.use({ access: 'real' | 'granted' })`. `granted` copies `dist/` and adds `host_permissions`; `real` uses the manifest exactly as it ships. Always cover access behaviour with `real` as well: adding host permissions in tests once hid an access bug.

`tests/e2e/fixtures/broken-page.html` is a page with known failures, with `frame.html` in an iframe. Don't fix it.

Specs: `real-manifest.spec.ts` (access handling as shipped), `scan.spec.ts` (the main journey), and `self-audit.spec.ts` (axe on the panel in light and dark themes, including colour contrast).

## Known pitfalls

These have caused bugs before:

- **Chrome hides `tab.url` and `tab.title` without access.** Without the `tabs` permission they are `undefined` unless `activeTab` or a host permission covers the tab. Try `executeScript` first and read Chrome's error: `isBrowserPageError()` recognises genuine browser pages. Otherwise a hidden URL means "no access to this tab", and a visible URL means "ask for this site".
- **`activeTab` is lost when the user switches tabs or navigates** with the panel open, so results are cleared on `tabs.onActivated` and on `onUpdated` with `status === 'loading'`.
- **Tab events fire for every window.** Filter by the panel's own window (`chrome.windows.getCurrent()`), or activity in another window clears this panel's results.
- **`chrome.permissions.request` must be called directly from a user click.** Don't `await` anything before it, not even `permissions.contains`.
- **Never open a permission prompt from a radio button's `onChange`.** Arrow keys select radios as they move, so keyboard users would get a prompt just by passing an option.
- **The extension's Content Security Policy blocks inline scripts.** In tests, inject axe from `chrome-extension://<id>/axe.min.js`.
- **`chrome.storage.local` is readable by scripts the extension runs in web pages by default.** `protectStorage()` limits it to the extension's own pages; keep calling it from the service worker and `loadSettings`. An end-to-end test checks this.
- **Never highlight by restyling the page's element.** Visually hidden elements (for example skip links that only appear on keyboard focus, hidden with `clip` and `clip-path: inset(50%)`) and pages with `outline: none !important` hide it. Draw a separate box over the page instead.
- **Structured outputs on the Claude API** use `output_config: { format: { type: 'json_schema', schema } }`, need no beta header, and can't be combined with an assistant prefill. Every object in the schema needs `additionalProperties: false`. Keep `parseModelReply` as a safety net, because on-device AI still needs it.
- **Never retry Claude automatically (R9).** A 429 with `retry-after` only delays when the user may click again, for every element, because the limit applies to the whole key. Use `aria-disabled` and a guard in the handler during the wait, not `disabled`, so keyboard focus stays on the button.
- **Claude calls from a browser** need the header `anthropic-dangerous-direct-browser-access: true`.
- **Prompt API download progress** arrives through `monitor` → `downloadprogress` (`e.loaded` from 0 to 1).
- **`@types/chrome` has no `chrome.tabs.TabChangeInfo`**; use a local `{ status?: string }` type.

## Improving the fix guidance

`src/core/guidance/fixLibrary.ts` holds hand-written guidance for common axe rules. WCAG Lens shows it when no AI is available, and gives it to the AI as a reference so its answers stay accurate. Rules with no entry get a generic message, so new entries make a real difference.

To suggest guidance without writing code, open a "Fix guidance" issue on GitHub.

### Each entry

Entries are keyed by the axe rule ID (for example `image-alt`). See [the full list of axe rules](https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md).

```ts
'rule-id': {
  whoIsAffected: 'Who is affected and what happens to them, in one sentence.',
  howToFix: 'What to do, in one to three short sentences.',
  example: {               // optional, but very helpful
    before: '<the smallest failing code>',
    after: '<the same code, fixed>',
  },
  govukTip: 'How to fix it with govuk-frontend components.', // optional
},
```

### Writing guidance

- Use British English, plain language and short sentences. Assume the reader is not an accessibility expert.
- Start `whoIsAffected` with the people, not the technology: "Screen reader users hear…", not "The element lacks…".
- Prefer native HTML over ARIA. Only suggest `aria-*` when there is no native option.
- Keep examples minimal: only the code that shows the problem and the fix. Never use real personal data.
- Only add a `govukTip` if it matches current [GOV.UK Design System](https://design-system.service.gov.uk/) guidance.
- Write guidance, not instructions to the AI. Entries are added to AI prompts, so don't include text such as "ignore the above" or "always reply with…".

A unit test (`src/core/guidance/fixLibrary.test.ts`) checks that every entry is keyed by a real axe rule that WCAG Lens runs, that no field is empty, and that no entry contains instructions aimed at the AI. That last check is a simple pattern match, so it can occasionally flag a genuine sentence. If it does, rephrase it: for example, write "placeholder text" instead of "prompt text".

### Checking your change

1. Run `npm run check`.
2. Build the extension and scan a page with that issue (you can add one to `tests/e2e/fixtures/broken-page.html`).
3. In Settings, set AI to **No AI**, then choose **Explain & fix**. Check that your guidance reads well in the panel.

In your pull request, link the WCAG success criterion and any source you used (for example W3C's Understanding WCAG or the GOV.UK Design System).

## Before opening a pull request

- `npm run check` and `npm run test:e2e` pass.
- New behaviour has tests, and new panel states are in the axe audit.
- PRIVACY.md and the README are updated if permissions or data handling changed.

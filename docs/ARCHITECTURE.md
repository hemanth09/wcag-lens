# Architecture

WCAG Lens is a Manifest V3 Chrome extension with a React side panel. This document describes how the code is organised and why. The rules behind it are in [DESIGN-PRINCIPLES.md](DESIGN-PRINCIPLES.md) (referred to as R1 to R9).

## Layers

The code is split into four layers. Imports only point down this list, and `.oxlintrc.json` enforces it with per-folder `no-restricted-imports` and `no-restricted-globals` rules.

| Layer | Folder | May import | Calls `chrome.*` | Uses React |
|---|---|---|---|---|
| UI | `src/sidepanel/` | everything below | No | Yes |
| Chrome adapters | `src/platform/` | `core` | Yes (with `src/background/`) | No |
| AI engines | `src/ai/` | `core` | No | No |
| Domain logic | `src/core/` | `core` only | No | No |

As a result, `core` and `ai` are plain TypeScript that can be unit-tested without a browser, the UI is tested with in-memory fakes of `platform` and no Chrome mock at all, and moving to another browser would only touch `platform`.

## How a scan and a fix flow through the code

```
Toolbar icon click ──► src/background (opens the side panel; the click grants activeTab)
                                   │
              src/sidepanel (React 19): App shell → features/scan, features/settings
                                   │  hooks: useScan, useExplain, useHighlight
        ┌──────────────────────────┼─────────────────────────────┐
        ▼                          ▼                             ▼
  platform/scanner.ts         ai/explain.ts                core/report/markdownReport.ts
  chrome.scripting:           chooseEngine(settings):
  1. inject axe.min.js         'off'      → built-in guidance
  2. run axe (pageScripts)     'claude'   → Claude if a key is saved
  3. mark an element           'auto'     → Gemini Nano if available
        │                          │
  core/axe/normalize.ts       ai/prompt.ts: buildUserPrompt (core/privacy/redact.ts,
  core/scan/access.ts         core/guidance/fixLibrary.ts) / parseModelReply
  (which errors to show)           │
                          ┌────────┴─────────┐
                     ai/onDevice.ts        ai/claude.ts
                     LanguageModel         fetch api.anthropic.com/v1/messages
```

## Modules

### `src/core/`: domain logic

- **`types.ts`**: the shared types (`Issue`, `ScanResult`, `Settings`, `FixSuggestion` and so on).
- **`axe/config.ts`**: which axe tags are run, and helpers for targets inside frames or shadow DOM (joined with ` >>> `).
- **`axe/normalize.ts`**: turns axe's results into a `ScanResult`, parses WCAG tags (`wcag143` becomes `1.4.3`), sorts by impact, and counts and filters issues.
- **`scan/access.ts`**: decides which pages can be scanned, and turns Chrome's injection errors into errors the UI can explain (no access to this tab, permission needed for this site, or a browser page that can never be scanned).
- **`guidance/fixLibrary.ts`**: hand-written guidance for about 25 common rules. It is both the fallback when no AI is available (R7) and reference material given to the AI.
- **`privacy/redact.ts`**: removes form values, sensitive `data-` attributes, textarea content, emails, phone numbers, tokens and URL query strings before any AI sees a snippet (R5). It then shortens long snippets without cutting a tag in half: the root element's opening and closing tags are kept, and the cut is marked.
- **`report/markdownReport.ts`**: the Markdown report, with page text escaped and URL query strings left out.
- **`settings/settings.ts`**: default settings, validation of stored settings, and key masking.

### `src/platform/`: Chrome adapters

- **`tabs.ts`**: the active tab, and a listener for tab switches and navigation in the panel's own window.
- **`scanner.ts`** and **`pageScripts.ts`**: inject axe into every frame the extension may access and run it, then send back only what the panel uses. "Show on page" draws a box over the page with a details card (tag, size, role and accessible name) rather than restyling the page's element. Functions in `pageScripts.ts` are sent into the page on their own, so they must be self-contained.
- **`permissions.ts`**: optional permissions, always requested straight from a click, and given back when no longer needed (R4).
- **`storage.ts`**: settings in `chrome.storage.local`, limited to the extension's own pages so scripts run in web pages cannot read the API key (R3).

### `src/ai/`: AI engines

- **`prompt.ts`**: the system prompt, the response schema, building the prompt (with the page HTML fenced and marked as untrusted, and a fix format for each code style), and parsing replies.
- **`onDevice.ts`**: Chrome's Prompt API (Gemini Nano). One shared base session, a fresh copy for each request, download progress, and status updates.
- **`claude.ts`**: Claude with the user's own key. Structured outputs, a timeout, no cookies or redirects, plain-English errors, and rate-limit handling that never retries by itself (R9).
- **`explain.ts`**: chooses the engine, and falls back to built-in guidance with a note saying why if the AI fails (R7).

### `src/sidepanel/`: the interface

- **`main.tsx`** and **`App.tsx`**: providers, the header and the switch between the scan and settings views. The scan view stays mounted, so results survive a visit to Settings.
- **`context/`**: one polite live region for announcements, settings loading and saving, and Claude's rate-limit wait shared by the whole panel.
- **`features/scan/`**: the scan state machine (`useScan`), results, filters, access notices and the AI badge.
- **`features/scan/issue/`**: each issue and element, "Show on page", and "Explain & fix" (with Cancel, the on-device download question, and the rate-limit countdown).
- **`features/settings/`**: AI mode, code style, Claude key and the privacy summary.

### Other

- **`src/background/index.ts`**: the service worker. Opens the side panel on a toolbar click and protects storage on start-up.
- **`public/manifest.json`**: permissions `activeTab`, `scripting`, `sidePanel` and `storage`; optional access to websites and to `api.anthropic.com`; a strict Content Security Policy.
- **`scripts/zip.sh`**: the reproducible Web Store zip (R8).

## Key decisions

1. **A Chrome extension rather than a web app.** A web app cannot scan other sites because of cross-origin rules, and an extension runs on the real page the user is looking at.
2. **On-device Gemini Nano as the default AI.** It is free and private (R1, R2). The trade-off is hardware: desktop only, about 22 GB of free disk space, and a capable GPU or 16 GB of RAM. The model downloads on first use, after the user agrees.
3. **Claude with the user's own key, not a proxy.** A proxy would cost money to run and would handle users' data (R1, R2).
4. **A hand-written guidance library** as both fallback and grounding for the AI (R7).
5. **A side panel rather than a popup**, so results stay open while inspecting the page.
6. **`activeTab` plus optional host permissions** rather than access to all sites at install (R4). The `tabs` permission is deliberately not used.
7. **axe-core bundled with the extension**, never loaded from a CDN: Manifest V3 forbids remote code.
8. **`chrome.storage.local` for the key**, not `sync`, so it never leaves the device through Google sync.
9. **One redaction path for every engine** (R5).
10. **A Markdown report**, because it pastes cleanly into GitHub, Jira and Confluence.

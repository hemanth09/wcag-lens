# Design principles

WCAG Lens is built around nine principles. Each has an ID (R1 to R9) that code comments and test names refer to, so the code and tests that protect each one are easy to find. A change that would break one of these needs a strong reason and a discussion first.

## R1: No running costs

The project has no servers and pays for no APIs. Everything runs in the user's browser. The only cost of publishing is the one-off Chrome Web Store registration fee.

This rules out, for example, a hosted proxy for AI requests: it would cost money to run and would see users' data.

## R2: Private by default

Scans run in the browser. The default AI runs on the user's device. Nothing from a page is uploaded unless the user chooses Claude mode, and even then only when they ask for a fix.

This means the pages being checked stay on the user's device, and it is the main reason to choose it.

## R3: Never ship an API key

Claude mode only works with the user's own key. Any key built into an extension can be extracted by anyone who installs it.

The user's key is stored in `chrome.storage.local` (never synced), limited to the extension's own pages, and sent only to `api.anthropic.com`.

## R4: Minimal permissions at install

Installing the extension must not show a "read and change all your data on all websites" warning. It uses `activeTab`, which gives access only to the tab where the user clicked the toolbar icon. Wider access is optional, requested at runtime from a user's click, and given back when it is no longer needed.

The `tabs` permission is deliberately not used, because it shows a "read your browsing history" warning.

## R5: Redact before any AI sees a snippet

Form values, emails, phone numbers, tokens, sensitive `data-` attributes and URL query strings are removed before any AI model sees a page snippet, including the on-device model. Using one code path for every engine means behaviour is the same whichever AI is chosen, and there is no "private mode" to forget.

## R6: The extension's own interface meets WCAG 2.2 AA

An accessibility tool that isn't accessible would undermine itself. The side panel is audited with axe in every test run, and in real Chromium in light and dark themes, including colour contrast. Every control is keyboard-operable and labelled, and outcomes are announced through one polite live region.

## R7: Works with no AI at all

Gemini Nano needs fairly powerful hardware, and many people won't have it. A hand-written guidance library for common rules always gives a useful answer. If the chosen AI fails, the built-in guidance is shown with a note saying why.

The same guidance is also given to the AI models as reference, which keeps a small on-device model accurate.

## R8: Open source and verifiable

CI builds the Web Store zip from the repository, reproducibly, and prints its checksum. Anyone can rebuild a tagged version and check it matches the source. This supports R3 and R4: people can see exactly what the extension does with their pages and keys.

## R9: No automatic AI requests

An AI request is only sent when the user clicks "Explain & fix" (or "Try AI again"). Nothing is sent when results load, and nothing is retried automatically, not even after a rate limit. This matters for privacy, and for users paying for their own API key.

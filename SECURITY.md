# Security policy

WCAG Lens handles page content and, optionally, a user's own Claude API key, so security reports are very welcome.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private vulnerability reporting instead: go to the repository's **Security** tab and choose **Report a vulnerability**.

Include what you found, how to reproduce it, and the version you tested (shown in `chrome://extensions`). You should get a reply within 7 days.

## How the API key is protected

These protections follow the project's [design principles](docs/DESIGN-PRINCIPLES.md), in particular R2 (private by default), R3 (never ship an API key), R4 (minimal permissions) and R5 (redact before any AI sees a snippet).

- Stored in `chrome.storage.local` (this device only, never synced), with access limited to the extension's own pages and service worker. Scripts WCAG Lens runs inside web pages to scan them cannot read it.
- Sent only to `api.anthropic.com`, without cookies, and never to a redirect.
- Never shown in full in the panel.

## In scope

- Personal data or secrets reaching an AI model despite redaction (`src/core/privacy/redact.ts`)
- The API key leaking anywhere other than `api.anthropic.com`
- Page content running code in, or changing, the extension's UI
- Permissions being used beyond what `PRIVACY.md` describes

## Supported versions

Only the latest version on the Chrome Web Store is supported.

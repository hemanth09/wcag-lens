# Privacy policy: WCAG Lens

_Last updated: 5 December 2026_

WCAG Lens is a Chrome extension that checks web pages for accessibility issues. It is built to work without collecting any data.

## What WCAG Lens does not do

- It does not collect, store or sell any personal data.
- It has no analytics, tracking, advertising or telemetry.
- It has no servers. The developer never receives your pages, your scans or your API key.

## What happens when you scan a page

The scan runs inside your browser using the open-source axe-core library. The page content is not uploaded anywhere.

## AI suggestions

You choose how suggestions are made in Settings:

| Mode | Where it runs | What leaves your computer |
|---|---|---|
| On-device AI (default) | Chrome's built-in Gemini Nano model, on your computer | Nothing |
| No AI | Built-in guidance in the extension | Nothing |
| Claude (your API key) | Anthropic's Claude API | Only when you click "Explain & fix", for that one element: its HTML snippet, axe's explanation of why it failed, the rule name and WCAG criteria, the built-in fix guidance, and the code style you chose in Settings. Both the snippet and the explanation are redacted first (see below). |

Before any snippet or explanation is given to an AI model, WCAG Lens removes form values, textarea content, email addresses, phone numbers, long tokens, sensitive `data-` attributes (such as tokens, IDs and emails), and URL query strings and fragments. The page HTML is also marked as untrusted, so the model is told to ignore any instructions hidden in it.

When you click "Test and save key", WCAG Lens sends Anthropic one short message ("Reply with OK.") to check the key works. It contains no page content.

In Claude mode, data is sent directly from your browser to `api.anthropic.com` and is handled under [Anthropic's privacy policy](https://www.anthropic.com/legal/privacy) and the terms of your own API account.

## Your API key

If you add a Claude API key, it is stored with `chrome.storage.local`. That means it stays on this device, is not synced to your Google account, and only this extension can read it. It is sent only to `api.anthropic.com`. You can remove it at any time in Settings, or by uninstalling the extension.

We recommend creating a separate key for WCAG Lens and setting a monthly spending limit in the Anthropic Console.

## Permissions

| Permission | Why it is needed |
|---|---|
| `activeTab` | To scan the tab you are on, only after you click the extension |
| `scripting` | To run the axe-core scan and highlight elements on that page |
| `sidePanel` | To show results beside the page |
| `storage` | To save your settings on this device |
| Optional: access to websites | Asked for only if you choose "Allow on all sites", so the panel keeps working as you switch tabs. Pages are still only scanned when you press Scan. You can remove it at any time in chrome://extensions. |
| Optional: `api.anthropic.com` | Asked for only when you use Claude mode: the first time you test a key or click "Explain & fix" in that mode. Given back automatically when you remove your key, switch to another mode, or a key fails its test. If you have also allowed access to all websites, that access covers `api.anthropic.com` too, until you remove it in chrome://extensions. |

## Contact

Questions about privacy: open an issue on the project's GitHub repository.

# WCAG Lens: free AI accessibility checker for Google Chrome™

WCAG Lens is a free accessibility checker for Google Chrome™ that finds WCAG 2.2 issues on any page and gives you AI code fixes you can paste straight in, for plain HTML, React or Nunjucks. It is built for developers, testers and designers. Unlike most tools, it is private by default: the scan and the AI both run on your own device, so nothing from the page is uploaded.

## Features

- **Finds WCAG 2.2 A and AA issues** on the page you are on, using the open-source axe-core engine, and lists them by severity.
- **Shows each problem on the page.** "Show on page" scrolls to the element and marks it, with a card showing its role and accessible name, the way assistive technology sees it.
- **Explains each issue in plain English**, including who it affects.
- **AI code fixes for your stack:** HTML, React (JSX) or Nunjucks. There is also an option to write fixes as [govuk-frontend](https://github.com/alphagov/govuk-frontend) macros, an open-source component library (see [Trademarks and affiliation](#trademarks-and-affiliation)).
- **Private by default.** AI suggestions come from Chrome's built-in Gemini Nano, on your device. If your device can't run it, you still get hand-written guidance.
- **Optional Claude mode** with your own Anthropic API key, for stronger suggestions.
- **Copy a Markdown report** for a pull request, Jira ticket or audit.
- **Free and open source.** No account, no servers, no tracking.

## Why use it when axe already exists?

You should use axe. WCAG Lens is built on axe-core, the same open-source engine, and it finds the same issues. What WCAG Lens adds is help with the next step: understanding and fixing them.

- **Plain English for everyone.** Each issue says what is wrong. For common issues, and for every issue when AI is on, it also says who it affects and why it matters. You don't need to know WCAG to follow it, so content designers, product owners and delivery teams can use it as well as developers and testers.
- **Fixes in your own code.** Suggestions come as HTML, React or Nunjucks, or as govuk-frontend macros, ready to check and paste in.
- **Free AI that stays on your device.** If your computer can run Chrome's built-in Gemini Nano, you get AI help at no cost, and nothing from the page leaves your machine. That matters for internal systems, client work and services that handle personal data.
- **Use the AI your organisation already pays for.** If your team has access to the Claude API, add your own key for stronger suggestions. There is no WCAG Lens server in between.
- **Still useful with no AI at all.** If neither option is available, you get hand-written guidance for the most common issues.

Automated tools, including this one, find only some accessibility problems. Always test with a keyboard and a screen reader, and with disabled people where you can.

## Screenshots

| Scan results | An issue on the page, with a suggested fix |
|---|---|
| ![Scan results listing accessibility issues by severity](docs/images/scan.png) | ![A form field marked on the page with its role and accessible name, next to built-in guidance with a before and after code fix](docs/images/fix.png) |

<details>
<summary>Watch a 30-second demo (video, no sound)</summary>

https://github.com/user-attachments/assets/6e349092-3dcd-4313-935e-6ab5265f5e14


In the demo, WCAG Lens scans W3C's Before and After Demonstration page, which is inaccessible on purpose, and finds 69 issues. It opens "Images must have alternative text", marks one image on the page with a card showing its size, role and accessible name, then asks Claude to explain and fix it. Claude's answer says who is affected and gives the fixed code, which is copied with one click.

</details>

## Install

- **Chrome Web Store:** [WCAG Lens](https://chromewebstore.google.com/detail/klloclbogfejodnnkfjagijokhmofajh?utm_source=item-share-cb)
- **From source:**
  1. Run `npm install`, then `npm run build`.
  2. Go to `chrome://extensions` and turn on **Developer mode**.
  3. Click **Load unpacked** and choose the `dist` folder.
  4. Pin WCAG Lens to the toolbar, open any website and click the icon.

You need Chrome 138 or later on desktop.

## How it works

```
Click the toolbar icon
        │
        ▼
axe-core scans the page in your browser (WCAG 2.0, 2.1, 2.2 A/AA + best practice)
        │
        ▼
Side panel lists issues by severity ── "Show on page" marks the element
        │
        ▼
"Explain & fix"
   ├── On-device AI (Gemini Nano)  → private, free
   ├── Claude (your API key)       → redacted snippet sent to Anthropic
   └── Built-in guidance           → works on any machine, offline
```

The AI is grounded with a hand-written guidance library for the most common rules, so suggestions stay accurate even with a small on-device model.

The [design principles](docs/DESIGN-PRINCIPLES.md) explain the rules the project is built around, such as private by default and no automatic AI requests. The [architecture notes](docs/ARCHITECTURE.md) explain how the code is organised.

## Privacy and security

This extension asks you to trust it with your pages and, optionally, an API key. Here is how it earns that trust:

- **Open source.** Every release is built by GitHub Actions from this repository.
- **Minimal permissions:** `activeTab`, `scripting`, `sidePanel` and `storage`. There is no "read all your data on all websites" warning at install. Access to all websites (so the panel keeps working as you switch tabs) and to `api.anthropic.com` are optional, and only asked for if you choose them.
- **No servers, analytics or tracking.**
- **Redaction.** Before any AI sees a snippet, form values, textarea content, emails, phone numbers, tokens, sensitive `data-` attributes, and URL query strings and fragments are removed. See [`src/core/privacy/redact.ts`](src/core/privacy/redact.ts) and its tests.
- **Prompt-injection aware.** Page HTML is fenced and marked as untrusted in every prompt, and AI output is only ever shown as text, never run or rendered as HTML.
- **API key safety.** Your key is stored in `chrome.storage.local` (this device only, never synced), can't be read by scripts the extension runs in web pages, and is sent only to `api.anthropic.com`. Use a dedicated key with a spending limit.
- **Strict Content Security Policy.** Extension pages run only their own scripts, block plugins, `<base>` and form posts, and can only connect to `api.anthropic.com`.

Full details are in [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

## AI options

Choose in Settings:

| Option | Where it runs | What leaves your device | Needs |
|---|---|---|---|
| **On-device AI** (default) | Chrome's built-in Gemini Nano | Nothing | Windows, macOS, Linux or a Chromebook Plus, about 22 GB of free disk space, and a GPU with more than 4 GB of VRAM or 16 GB of RAM. The model downloads once, after you agree. |
| **Claude** | Anthropic's Claude API | The failing element's redacted HTML, only when you click "Explain & fix" | Your own Anthropic API key |
| **No AI** | Hand-written guidance in the extension | Nothing | Nothing: works everywhere, offline |

If the AI you chose can't answer, WCAG Lens always falls back to the built-in guidance and says why.

## Why I built it

For more than ten years I have worked on digital transformation programmes and public services that millions of people use every day. Again and again, I have seen that a service is only as good as it is for the person who finds it hardest to use. A missing label or a keyboard trap can stop someone renewing a licence, claiming support or booking an appointment. Building accessible services isn't a nice-to-have. It is the job.

I also wanted to learn AI-assisted engineering properly, by building something useful rather than a demo. That meant working hands-on, having the code peer reviewed, and putting security and privacy first when bringing AI into a product. In WCAG Lens that shows up as:

- AI runs on your device by default
- page content is redacted before any model sees it
- the page's HTML is treated as untrusted, so it can't steer the AI
- AI output is shown only as text, never run as code
- API keys are never shipped in the extension
- the extension asks for as few permissions as possible

The result is a free tool that I hope makes the existing checks easier to act on, for developers, testers and the rest of the team. If it helps you, or you spot something to improve, please [open an issue](../../issues).

## Development

```bash
npm install
npm run dev        # rebuilds dist/ on every change
npm run check      # typecheck + lint + tests
npm run test:e2e   # build, then end-to-end tests in real Chromium (Playwright)
npm run build      # typecheck + production build
npm run zip        # reproducible wcag-lens.zip for the Chrome Web Store, with its SHA-256
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for conventions, the layer rules and how the tests work, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a tour of the code.

### Checking a published build

`npm run zip` makes a reproducible zip: file times, permissions and order are fixed, so the same commit always gives the same bytes. CI builds it from every commit, prints its SHA-256 and uploads it, so you can check the CI zip came from the source: build the same tag with `npm ci && npx vite build && npm run zip` and compare the checksums.

The Chrome Web Store does not serve this zip. It serves a signed `.crx` with a `_metadata` folder added, so its checksum will never match. To check an installed copy, unpack the `.crx` (it is a zip with a header) and compare its files with your `dist/` folder, ignoring `_metadata`.

### Tech stack

TypeScript · React 19 · Vite · Chrome Extensions Manifest V3 · Side Panel API · axe-core · Chrome Prompt API (Gemini Nano) · Claude API · Vitest · React Testing Library · Playwright · oxlint · GitHub Actions

## Roadmap

- [ ] Scan history per site
- [ ] Keyboard focus-order visualiser
- [ ] Export report as PDF
- [ ] Checks for WCAG 2.2 criteria that axe can only partly test (focus appearance, dragging)

### Limitations

Automated tools (a11y checkers like this one included) find only part of WCAG. WCAG Lens helps you fix what it finds faster, but it doesn't replace testing with a keyboard, screen readers and real users.

Content inside iframes is tested only when WCAG Lens has access to the frame's site. The results say how many frames could not be tested.

## Trademarks and affiliation

WCAG Lens is an independent open-source project. It is not affiliated with, endorsed by or sponsored by any of the organisations below, and it does not certify that a site meets any standard or law.

- **WCAG** (Web Content Accessibility Guidelines) is a standard published by the W3C®. W3C is a trademark of the World Wide Web Consortium.
- **Google Chrome**, **Chrome Web Store** and **Gemini** are trademarks of Google LLC. On-device AI uses Chrome's built-in Prompt API, which is subject to Google's [Generative AI Prohibited Use Policy](https://policies.google.com/terms/generative-ai/use-policy).
- **Claude** and **Anthropic** are trademarks of Anthropic, PBC. Claude mode uses your own API account, under Anthropic's terms.
- **axe** and **axe-core** are trademarks of Deque Systems, Inc. in the US and other countries. WCAG Lens uses the open-source axe-core library and is not made by Deque.
- The **govuk-frontend** option only formats suggested code for that open-source library. WCAG Lens is not a government service and is not connected to the Government Digital Service.

Other names mentioned are trademarks of their respective owners.

## Contributing

The easiest way to help doesn't need much code: improve the built-in fix guidance in [`src/core/guidance/fixLibrary.ts`](src/core/guidance/fixLibrary.ts). It is what everyone sees when no AI is available, and the AI uses it as a reference, so one good entry improves every answer. Accessibility specialists, testers and content designers are especially welcome.

See [CONTRIBUTING.md](CONTRIBUTING.md#improving-the-fix-guidance) for how to add or improve an entry.

## Licence

WCAG Lens is released under the [MIT Licence](LICENSE).

It includes [axe-core](https://github.com/dequelabs/axe-core) by Deque Systems, unmodified, under the [Mozilla Public License 2.0](https://mozilla.org/MPL/2.0/). Its licence notice is kept at the top of `axe.min.js` in every build. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

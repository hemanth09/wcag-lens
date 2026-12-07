# Chrome Web Store listing

Ready-to-paste copy for the WCAG Lens listing (version 1.0.0). Keep it in step with `public/manifest.json` and [PRIVACY.md](../PRIVACY.md).

## Title

WCAG Lens: Free AI Accessibility Checker & Fixer

## Summary (128 of 132 characters)

Find WCAG 2.2 accessibility issues on any page and get AI code fixes for HTML, React and Nunjucks. Private: runs on your device.

## Category

Developer Tools

## Single purpose (for the review form)

Check the current web page for accessibility issues and explain how to fix them.

## Detailed description

WCAG Lens is a free accessibility checker for Google Chrome™. It finds WCAG 2.2 issues on the page you are on, explains them in plain English and suggests a code fix you can use straight away. The scan and, by default, the AI both run on your own device, so the pages you check stay with you.

WHAT IT CHECKS
• WCAG 2.0, 2.1 and 2.2 at levels A and AA, plus best practice, using the open-source axe-core engine.
• Issues are listed by severity: critical, serious, moderate and minor.
• "Show on page" scrolls to each element and marks it, with its role and accessible name.
• Content inside frames is checked where the extension has access, and you are told about any frame it could not check.

AI FIXES FOR YOUR CODE
• Each issue gets a plain-English explanation, who it affects, and a fix written for plain HTML, React (JSX) or Nunjucks.
• Fixes come from the on-device AI built into Chrome by default.
• Optional: use Claude with your own Anthropic API key for stronger suggestions.
• No suitable AI on your computer? You still get hand-written guidance for common issues.
• Copy a Markdown report for a pull request, ticket or audit.

PRIVACY
• No account, no servers, no analytics, no tracking.
• Nothing leaves your device unless you choose Claude mode. Even then, only the failing element is sent, after form values, emails, numbers and tokens are removed, and only when you click "Explain & fix".
• Your API key stays on your device and is sent only to Anthropic.
• Open source, and every release is built from the public code.

WHO IT IS FOR
Developers, QA and test teams, and designers who want to find and fix accessibility issues as they work.

PERMISSIONS
• activeTab: to scan the tab you are on, only after you click the extension.
• scripting: to run the axe-core scan and highlight elements on that page.
• sidePanel: to show results beside the page.
• storage: to save your settings on this device.
• Access to websites (optional): only if you choose "Allow on all sites", so the panel keeps working as you switch tabs.
• api.anthropic.com (optional): only when you use Claude mode.

Automated checks find some accessibility issues, not all, and passing them does not mean a site meets any law or standard. Always test with a keyboard and a screen reader too.

WCAG Lens is an independent project and is not affiliated with or endorsed by the W3C, Google, Anthropic or Deque Systems. Google Chrome is a trademark of Google LLC. Claude is a trademark of Anthropic, PBC.

## Screenshot captions (1280 × 800)

1. Scan any page and see WCAG 2.2 issues listed by severity.
2. Show an issue on the page, with its role and accessible name.
3. Get a plain-English explanation and a code fix for your code.
4. Private by default: on-device AI, with optional Claude and built-in guidance.
5. Copy a Markdown report for your pull request or ticket.

## Before submitting

- **Privacy practices form:** declare that the extension handles **website content** (in Claude mode, a redacted snippet is sent to Anthropic at the user's request) and **authentication information** (the user's own API key, stored locally). Certify the Limited Use statements: data is used only for the extension's single purpose, never sold, and never used for advertising or credit decisions.
- **Privacy policy URL:** host PRIVACY.md (for example on GitHub Pages) and link it.
- **Permission justifications:** use the one-line reasons above. They must match PRIVACY.md.
- **Names and logos:** don't use the Chrome, Google, Gemini, Claude, W3C or GOV.UK names or logos in the extension's name, icon or screenshots, beyond plain references such as "for Google Chrome™".
- **"Free" in the title:** fine while the extension is free. Remove it if a paid tier is ever added, or the listing would become misleading.

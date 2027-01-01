/**
 * Hand-written guidance for the most common axe rules.
 *
 * This is the free, offline baseline that works on every machine. When an AI
 * model is available, the matching entry is also given to the model as
 * reference so its answer stays grounded in correct WCAG practice.
 */

export interface FixEntry {
  whoIsAffected: string;
  howToFix: string;
  example?: { before: string; after: string };
  govukTip?: string;
}

export const FIX_LIBRARY: Record<string, FixEntry> = {
  'image-alt': {
    whoIsAffected: 'Screen reader users hear nothing useful, or just the file name.',
    howToFix:
      'Add an alt attribute that describes the purpose of the image. If the image is purely decorative, use an empty alt (alt="") so screen readers skip it.',
    example: {
      before: '<img src="chart.png">',
      after: '<img src="chart.png" alt="Applications rose 20% from March to June">',
    },
  },
  'svg-img-alt': {
    whoIsAffected: 'Screen reader users hear an unnamed graphic and miss the information it conveys.',
    howToFix:
      'Give the SVG a short title that describes what the image conveys and link to it with aria-labelledby. Hide purely decorative SVGs with aria-hidden="true" and remove role="img".',
    example: {
      before: '<svg role="img" viewBox="0 0 12 12"><path d="M1 10L5 6L8 7L11 2" fill="none" stroke="currentColor"/></svg>',
      after: '<svg role="img" aria-labelledby="trend-title" viewBox="0 0 12 12"><title id="trend-title">Sales are rising</title><path d="M1 10L5 6L8 7L11 2" fill="none" stroke="currentColor"/></svg>',
    },
  },
  'color-contrast': {
    whoIsAffected: 'People with low vision or colour blindness, and anyone reading in bright light.',
    howToFix:
      'Increase the contrast between text and background to at least 4.5:1 for normal text, or 3:1 for large text (24px, or 18.66px bold). Darken the text or lighten the background.',
    example: {
      before: '.hint { color: #999; background: #fff; } /* 2.8:1 */',
      after: '.hint { color: #595959; background: #fff; } /* 7:1 */',
    },
    govukTip: 'Use the GOV.UK Design System colour palette, e.g. $govuk-secondary-text-colour for hint text.',
  },
  label: {
    whoIsAffected: 'Screen reader and voice control users cannot tell what the field is for.',
    howToFix:
      'Give every form field a visible <label> linked with for/id. Placeholder text is not a label because it disappears when the user types.',
    example: {
      before: '<input type="email" placeholder="Email">',
      after: '<label for="email">Email address</label>\n<input type="email" id="email" autocomplete="email">',
    },
    govukTip: 'Use govukInput with a label: { text: "Email address" } instead of a bare input.',
  },
  'button-name': {
    whoIsAffected: 'Screen reader users hear "button" with no idea what it does.',
    howToFix:
      'Give the button visible text. For icon-only buttons, add visually hidden text or an aria-label.',
    example: {
      before: '<button><svg>…</svg></button>',
      after: '<button aria-label="Close menu"><svg aria-hidden="true">…</svg></button>',
    },
  },
  'input-button-name': {
    whoIsAffected: 'Screen reader users may hear an unnamed button and cannot tell what activating it will do.',
    howToFix:
      'Set the value of the input button to a short action label, such as "Check availability". If you use a button element instead, put the action in its visible text.',
    example: {
      before: '<input type="button" value="">',
      after: '<input type="button" value="Check availability">',
    },
  },
  'link-name': {
    whoIsAffected: 'Screen reader users hear "link" with no destination or purpose.',
    howToFix:
      'Make sure every link has text that describes where it goes. For image links, put the description in the image alt text.',
    example: {
      before: '<a href="/profile"><img src="avatar.png"></a>',
      after: '<a href="/profile"><img src="avatar.png" alt="Your profile"></a>',
    },
  },
  'link-in-text-block': {
    whoIsAffected: 'People with colour vision deficiencies may miss links that are marked only by a change of colour.',
    howToFix:
      'Underline links in running text. Do not show the underline only on hover or focus.',
    example: {
      before: '<p>You can send unused items back within 30 days. Read the <a href="/returns" style="color: #222; text-decoration: none">returns policy</a> for instructions.</p>',
      after: '<p>You can send unused items back within 30 days. Read the <a href="/returns" style="color: #222; text-decoration: underline">returns policy</a> for instructions.</p>',
    },
  },
  'html-has-lang': {
    whoIsAffected: 'Screen readers may read the page in the wrong accent or language.',
    howToFix: 'Add a lang attribute to the <html> element.',
    example: { before: '<html>', after: '<html lang="en-GB">' },
  },
  'html-lang-valid': {
    whoIsAffected: 'Screen readers cannot choose the correct pronunciation.',
    howToFix: 'Use a valid language code such as "en", "en-GB" or "cy".',
    example: { before: '<html lang="english">', after: '<html lang="en">' },
  },
  'document-title': {
    whoIsAffected: 'Screen reader users, and anyone switching between tabs, cannot identify the page.',
    howToFix: 'Add a unique, descriptive <title> that says what the page is for.',
    example: { before: '<title></title>', after: '<title>Check your answers – Apply for a licence – GOV.UK</title>' },
    govukTip: 'GOV.UK pattern: "Page name – Service name – GOV.UK". Prefix with "Error: " when the page has validation errors.',
  },
  'heading-order': {
    whoIsAffected: 'Screen reader users navigate by headings, and skipped levels make the structure confusing.',
    howToFix:
      'Use headings in order (h1, then h2, then h3) without skipping levels. Choose the level by structure, and use CSS for size.',
    example: { before: '<h1>Apply</h1>\n<h3>Your details</h3>', after: '<h1>Apply</h1>\n<h2>Your details</h2>' },
  },
  'empty-heading': {
    whoIsAffected: 'Screen reader users navigating by heading hear a blank stop and cannot tell what the section is about.',
    howToFix:
      'Give the heading visible text that describes the section. If the heading is only there for spacing, remove it and use CSS for the spacing.',
    example: { before: '<h2></h2>', after: '<h2>Delivery options</h2>' },
  },
  'page-has-heading-one': {
    whoIsAffected: 'Screen reader users expect an h1 to find the main topic of the page.',
    howToFix: 'Add exactly one <h1> that describes the main purpose of the page.',
  },
  region: {
    whoIsAffected: 'Screen reader users rely on landmarks to jump between parts of the page.',
    howToFix:
      'Place all content inside landmarks such as <header>, <nav>, <main> and <footer>.',
    example: { before: '<div class="content">…</div>', after: '<main id="main-content">…</main>' },
  },
  'landmark-one-main': {
    whoIsAffected: 'Screen reader and keyboard users cannot jump straight to the main content.',
    howToFix: 'Wrap the main content of the page in a single <main> element.',
  },
  bypass: {
    whoIsAffected: 'Keyboard users must tab through every navigation link on every page.',
    howToFix: 'Add a "Skip to main content" link as the first focusable element on the page.',
    example: {
      before: '<body>\n  <nav>…</nav>',
      after: '<body>\n  <a href="#main-content" class="skip-link">Skip to main content</a>\n  <nav>…</nav>',
    },
    govukTip: 'Use the govukSkipLink component.',
  },
  'aria-required-attr': {
    whoIsAffected: 'Assistive technology cannot announce the state of the widget.',
    howToFix:
      'Use the native HTML element if there is one, e.g. <input type="checkbox"> with a <label>: it has the right states and keyboard support built in. If you must keep a custom widget, add the ARIA attributes its role requires (e.g. aria-checked for role="checkbox"), keep them updated with script, and make it work with the keyboard (Space toggles a checkbox).',
    example: {
      before: '<div role="checkbox">Agree</div>',
      after: '<input type="checkbox" id="agree">\n<label for="agree">Agree</label>',
    },
    govukTip: 'Use govukCheckboxes rather than a custom checkbox.',
  },
  'aria-required-children': {
    whoIsAffected: 'Screen reader users can hear that a list or widget is present and miss the items it contains.',
    howToFix:
      'Use native HTML where it fits, such as a <ul> containing <li> elements. For a custom ARIA widget, give its children the roles required by the container role.',
    example: {
      before: '<div role="list"><div>Standard delivery</div></div>',
      after: '<ul><li>Standard delivery</li></ul>',
    },
  },
  'aria-valid-attr-value': {
    whoIsAffected: 'Assistive technology may ignore or misreport the element.',
    howToFix:
      'Check ARIA attribute values: IDs referenced by aria-labelledby or aria-describedby must exist, and true/false values must be spelled correctly.',
  },
  'aria-hidden-focus': {
    whoIsAffected: 'Keyboard users can focus something that screen readers cannot see, which is very confusing.',
    howToFix:
      'Do not put focusable elements inside aria-hidden="true". Either remove aria-hidden, or make the children unfocusable (tabindex="-1" or the inert attribute).',
  },
  'duplicate-id-aria': {
    whoIsAffected: 'Labels and descriptions may be read for the wrong element.',
    howToFix: 'Make every id unique on the page, especially ids referenced by labels and ARIA.',
  },
  list: {
    whoIsAffected: 'Screen readers cannot announce how many items are in the list.',
    howToFix: '<ul> and <ol> may only contain <li> elements (plus <script> or <template>).',
  },
  listitem: {
    whoIsAffected: 'Screen readers cannot announce the item as part of a list.',
    howToFix: 'Place every <li> directly inside a <ul> or <ol>.',
  },
  'frame-title': {
    whoIsAffected: 'Screen reader users cannot tell what an embedded frame contains.',
    howToFix: 'Give each <iframe> a title that describes its content.',
    example: { before: '<iframe src="map.html">', after: '<iframe src="map.html" title="Map of our office location">' },
  },
  'meta-viewport': {
    whoIsAffected: 'People with low vision cannot zoom in on mobile.',
    howToFix: 'Remove user-scalable=no and maximum-scale limits from the viewport meta tag.',
    example: {
      before: '<meta name="viewport" content="width=device-width, user-scalable=no">',
      after: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    },
  },
  'select-name': {
    whoIsAffected: 'Screen reader and voice control users cannot tell what the dropdown is for.',
    howToFix: 'Link a visible <label> to the <select> with for/id.',
    govukTip: 'Use govukSelect with a label, or consider radios for fewer than 8 options.',
  },
  'autocomplete-valid': {
    whoIsAffected: 'People with cognitive or motor impairments lose the help of browser autofill.',
    howToFix: 'Use a valid autocomplete token such as "email", "given-name" or "postal-code".',
    example: { before: '<input autocomplete="mail">', after: '<input autocomplete="email">' },
  },
  'target-size': {
    whoIsAffected: 'People with tremors or limited dexterity, and touch screen users, mis-tap small targets.',
    howToFix: 'Make interactive targets at least 24×24 CSS pixels, or space them so that a 24px circle around each does not overlap others (WCAG 2.2, 2.5.8).',
  },
  'nested-interactive': {
    whoIsAffected: 'Screen readers may not announce, or let users reach, the inner control.',
    howToFix: 'Do not put interactive elements (links, buttons, inputs) inside other interactive elements.',
  },
  'scrollable-region-focusable': {
    whoIsAffected: 'Keyboard users cannot scroll the content to read it.',
    howToFix: 'Make the scrollable container focusable with tabindex="0" and give it an accessible name.',
  },
};

export function getFixEntry(ruleId: string): FixEntry | undefined {
  return FIX_LIBRARY[ruleId];
}

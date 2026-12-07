import { act, screen, within } from '@testing-library/react';
import type { Issue } from '@/core/types';
import { requestClaudeAccess } from '@/platform/permissions';
import { highlightElement } from '@/platform/scanner';
import { seedStorage } from '@/platform/__mocks__/storage';
import { labelIssue } from '@/test/fixtures';
import { liveRegion, renderPanel } from '@/test/render';
import { IssueCard } from './IssueCard';
import { resetDownloadChoice } from './useExplain';

vi.mock('@/platform/permissions');
vi.mock('@/platform/scanner');
vi.mock('@/platform/storage');

const TAB_ID = 7;

function renderCard(issue: Issue = labelIssue) {
  return renderPanel(<IssueCard issue={issue} tabId={TAB_ID} />);
}

async function expand(user: ReturnType<typeof renderCard>['user']) {
  await user.click(screen.getByRole('button', { name: /Form elements must have labels/ }));
}

afterEach(() => seedStorage(undefined));

describe('IssueCard', () => {
  it('is a collapsed accordion that expands from its heading button', async () => {
    const { user } = renderCard();
    const toggle = screen.getByRole('button', { name: /Form elements must have labels/ });
    expect(screen.getByRole('heading', { level: 2 })).toContainElement(toggle);
    expect(toggle).toHaveAccessibleName(/1 element$/);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Affected elements')).not.toBeVisible();

    await expand(user);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('heading', { level: 3, name: 'Affected elements' })).toBeVisible();
    expect(screen.getByText(/WCAG 4\.1\.2/)).toBeVisible();
    const link = screen.getByRole('link', { name: /^Read the full rule guidance\s*\(opens in a new tab\)$/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
  });

  it('shows the element on the page in the scanned tab', async () => {
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Show on page' }));

    expect(highlightElement).toHaveBeenCalledWith(TAB_ID, ['#email']);
    // The details card, said in words for screen reader users.
    await vi.waitFor(() =>
      expect(liveRegion()).toHaveTextContent('Element marked on the page. Role: textbox. No accessible text.'),
    );
  });

  it('explains when the element cannot be found', async () => {
    vi.mocked(highlightElement).mockResolvedValueOnce({ status: 'not-found' });
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Show on page' }));

    expect(await screen.findByText(/could not be found/)).toBeVisible();
    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent(/could not be found/));
  });

  it('says when it can only outline the frame or component that holds the element', async () => {
    const issue = { ...labelIssue, nodes: [{ ...labelIssue.nodes[0], target: ['iframe', '#email'] }] };
    const { user } = renderCard(issue);
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Show on page' }));

    expect(highlightElement).toHaveBeenCalledWith(TAB_ID, ['iframe', '#email']);
    expect(await screen.findByText(/inside a frame or component/)).toBeVisible();
  });

  it('explains when the element is visually hidden, such as a skip link', async () => {
    vi.mocked(highlightElement).mockResolvedValueOnce({
      status: 'hidden',
      details: { label: 'a.govuk-skip-link', width: 1, height: 1, role: 'link', name: 'Skip to main content' },
    });
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Show on page' }));

    expect(await screen.findByText(/hidden on the page until it is used.*Its position is marked\./)).toBeVisible();
    await vi.waitFor(() =>
      expect(liveRegion()).toHaveTextContent(
        /skip link that appears when you press Tab.*Role: link\. Accessible text: Skip to main content\./,
      ),
    );
  });

  it('shortens a long accessible name in the announcement, like the card', async () => {
    vi.mocked(highlightElement).mockResolvedValueOnce({
      status: 'shown',
      details: { label: 'a.card', width: 300, height: 200, role: 'link', name: 'word '.repeat(60).trim() },
    });
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Show on page' }));

    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent(/Accessible text: (word ){15}word…\.$/));
  });

  it('explains when the element is not displayed at all', async () => {
    vi.mocked(highlightElement).mockResolvedValueOnce({ status: 'not-rendered' });
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Show on page' }));

    expect(await screen.findByText(/not displayed on the page right now/)).toBeVisible();
  });

  it('explains when access to the page has been lost', async () => {
    vi.mocked(highlightElement).mockRejectedValueOnce(new Error('Cannot access contents of the page'));
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Show on page' }));

    expect(await screen.findByText(/no longer has access to this page/)).toBeVisible();
  });

  it('gives built-in guidance, labelled as such, when no AI is available', async () => {
    // jsdom has no LanguageModel, so "auto" falls back to the library (R7).
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    expect(within(fix).getByText('Built-in guidance')).toBeVisible();
    expect(within(fix).getByText(/<label for="email">/)).toBeVisible();
    // Built-in guidance never changes, so there is nothing to ask again,
    // and it is not AI, so it carries no "AI can be wrong" note.
    expect(screen.queryByRole('button', { name: 'Ask again' })).not.toBeInTheDocument();
    expect(within(fix).queryByText(/AI suggestions can be wrong/)).not.toBeInTheDocument();
  });

  it('moves focus to the fix when the button that asked for it goes away, and announces it', async () => {
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    await vi.waitFor(() => expect(fix).toHaveFocus());
    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent('Suggested fix ready.'));
  });

  it('says why there is no AI answer in Claude mode with no key, without offering to try again', async () => {
    seedStorage({ aiMode: 'claude' });
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    expect(within(fix).getByText(/no API key is saved/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try AI again' })).not.toBeInTheDocument();
  });

  it('copies the fix', async () => {
    const { user } = renderCard();
    await expand(user);
    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    await user.click(await screen.findByRole('button', { name: 'Copy fix' }));

    expect(screen.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await navigator.clipboard.readText()).toContain('<label for="email">');
    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent('Fix copied to clipboard.'));
  });

  it('labels AI answers and warns they can be wrong', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: '{"explanation":"Add a label.","whoIsAffected":"Screen reader users","fixedCode":"<label>Email</label>"}' }],
        }),
      ),
    );
    const { user } = renderCard();
    await expand(user); // By now the stored settings (Claude mode) have loaded.

    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    expect(within(fix).getByText('Claude · your API key')).toBeVisible();
    expect(within(fix).getByText('Add a label.')).toBeVisible();
    expect(within(fix).getByText('AI suggestions can be wrong. Check the fix before you use it.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ask again' })).toBeEnabled();
  });

  it('falls back to built-in guidance when Claude fails, says why, and offers to try again (R7)', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 429 }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    expect(
      within(fix).getByText(/Your Claude rate limit or spending limit was reached\. Check your usage in the Claude Console\..*built-in guidance instead/),
    ).toBeVisible();
    expect(within(fix).getByText('Built-in guidance')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // No retry-after (e.g. a spending limit): nothing to wait for, so the button works at once.
    expect(screen.getByRole('button', { name: 'Try AI again' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Try AI again' })).not.toHaveAttribute('aria-disabled');
    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent(/Suggested fix ready\. Your Claude rate limit/));
  });

  it('waits out Claude\'s retry-after before "Try AI again" works, then says so, and sends nothing by itself (R9)', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response('{}', { status: 429, headers: { 'retry-after': '12' } }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const { user } = renderCard();
      await expand(user);
      await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

      const fix = await screen.findByRole('region', { name: 'Suggested fix' });
      expect(within(fix).getByText(/rate limit was reached\. You can try again in a moment\./)).toBeVisible();
      const retry = screen.getByRole('button', { name: 'Try AI again' });
      expect(retry).toHaveAttribute('aria-disabled', 'true');
      // A live countdown, given to screen readers as the button's description.
      expect(retry).toHaveAccessibleDescription(/You can ask again in 12 seconds\./);
      expect(retry).toBeEnabled(); // aria-disabled, not disabled, so focus can stay on it.

      // Clicking during the wait does nothing.
      retry.focus();
      await user.click(retry);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(retry).toHaveFocus();

      await act(async () => {
        vi.advanceTimersByTime(11_000);
      });
      expect(retry).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByText(/You can ask again in 1 second\./)).toBeVisible();

      await act(async () => {
        vi.advanceTimersByTime(1_000);
      });
      expect(retry).not.toHaveAttribute('aria-disabled');
      expect(screen.queryByText(/You can ask again in/)).not.toBeInTheDocument();
      expect(retry).toHaveFocus();
      await vi.waitFor(() => expect(liveRegion()).toHaveTextContent('You can try AI again now.'));
      // The wait ending never sends a request on its own (R9).
      await act(async () => {
        vi.advanceTimersByTime(30_000);
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      await user.click(retry);
      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    } finally {
      vi.useRealTimers();
    }
  });

  it('makes every element wait, because the rate limit is for the whole key', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response('{}', { status: 429, headers: { 'retry-after': '30' } }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const twoNodes = { ...labelIssue, nodes: [labelIssue.nodes[0], { ...labelIssue.nodes[0], target: ['#name'] }] };
      const { user } = renderCard(twoNodes);
      await expand(user);
      const [first, second] = screen.getAllByRole('button', { name: 'Explain & fix' });
      await user.click(first);
      await screen.findByRole('region', { name: 'Suggested fix' });

      // The other element has not asked yet, but must wait too.
      expect(second).toHaveAttribute('aria-disabled', 'true');
      await user.click(second);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      await act(async () => {
        vi.advanceTimersByTime(30_000);
      });
      expect(second).not.toHaveAttribute('aria-disabled');
      // One announcement for the panel, not one per element.
      await vi.waitFor(() => expect(liveRegion()).toHaveTextContent(/^You can try AI again now\.$/));
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks for Claude access from the "Explain & fix" click, and gives built-in guidance if refused', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    vi.mocked(requestClaudeAccess).mockResolvedValueOnce(false);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { user } = renderCard();
    await expand(user);
    expect(requestClaudeAccess).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    expect(requestClaudeAccess).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(within(fix).getByText(/needs permission to contact api\.anthropic\.com/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Try AI again' })).toBeEnabled();
  });

  it('never calls an AI until the user clicks (R9)', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { user } = renderCard();
    await expand(user);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(requestClaudeAccess).not.toHaveBeenCalled();
  });
});

/** An on-device model that still needs downloading, and a download that never finishes. */
function modelNotDownloaded() {
  const create = vi.fn<() => Promise<unknown>>(() => new Promise(() => undefined));
  (globalThis as Record<string, unknown>).LanguageModel = { availability: async () => 'downloadable', create };
  return create;
}

describe('IssueCard with an on-device model that is not downloaded yet', () => {
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).LanguageModel;
    resetDownloadChoice();
  });

  it('asks before downloading, with focus on the answer', async () => {
    const create = modelNotDownloaded();
    const { user } = renderCard();
    await expand(user);

    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    const question = await screen.findByRole('group', { name: /on-device AI model is not on this device yet/ });
    expect(within(question).getByRole('button', { name: 'Download and explain' })).toHaveFocus();
    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent(/22 GB .* Download it now\?/));
    expect(create).not.toHaveBeenCalled();
  });

  it('gives built-in guidance without downloading, if the user prefers', async () => {
    const create = modelNotDownloaded();
    const { user } = renderCard();
    await expand(user);
    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    await user.click(await screen.findByRole('button', { name: 'Use built-in guidance' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    expect(within(fix).getByText('Built-in guidance')).toBeVisible();
    expect(create).not.toHaveBeenCalled();
    expect(screen.queryByRole('group', { name: /not on this device yet/ })).not.toBeInTheDocument();
  });

  it('lets the user change their mind after choosing built-in guidance', async () => {
    modelNotDownloaded();
    const { user } = renderCard();
    await expand(user);
    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));
    await user.click(await screen.findByRole('button', { name: 'Use built-in guidance' }));

    const fix = await screen.findByRole('region', { name: 'Suggested fix' });
    expect(within(fix).getByText(/You chose the built-in guidance/)).toBeVisible();
    await vi.waitFor(() => expect(fix).toHaveFocus()); // The answer, not "Try AI again".
    await user.click(screen.getByRole('button', { name: 'Try AI again' }));

    expect(await screen.findByRole('button', { name: 'Download and explain' })).toHaveFocus();
  });

  it('does not ask again on other elements once the user has said no', async () => {
    const create = modelNotDownloaded();
    const twoNodes = { ...labelIssue, nodes: [labelIssue.nodes[0], { ...labelIssue.nodes[0], target: ['#name'] }] };
    const { user } = renderCard(twoNodes);
    await expand(user);
    const [first, second] = screen.getAllByRole('button', { name: 'Explain & fix' });
    await user.click(first);
    await user.click(await screen.findByRole('button', { name: 'Use built-in guidance' }));
    await screen.findByRole('region', { name: 'Suggested fix' });

    await user.click(second);

    await vi.waitFor(() => expect(screen.getAllByRole('region', { name: 'Suggested fix' })).toHaveLength(2));
    expect(screen.queryByRole('group', { name: /not on this device yet/ })).not.toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('downloads when the user agrees, and can be cancelled', async () => {
    const create = modelNotDownloaded();
    const { user } = renderCard();
    await expand(user);
    await user.click(screen.getByRole('button', { name: 'Explain & fix' }));

    await user.click(await screen.findByRole('button', { name: 'Download and explain' }));

    expect(create).toHaveBeenCalledTimes(1);
    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveFocus();

    await user.click(cancel);

    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent('Cancelled.'));
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Explain & fix' })).toHaveFocus();
  });
});
